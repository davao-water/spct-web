/**
 * The staff app's calls against Supabase: the admin_* and staff_* database
 * functions (supabase/05_frontend_api.sql), which check the signed-in staff
 * member against the Roles matrix, and Supabase email login. Same shapes as
 * the mock (mock.db.ts).
 */
import type { IAccountResponse } from "../../models/data/account/account.response";
import type { IDashboardSummaryRequest } from "../../models/data/dashboard/dashboard.request";
import type { IDashboardSummaryResponse } from "../../models/data/dashboard/dashboard.response";
import type { IEventResponse } from "../../models/data/event/event.response";
import type { INotificationResponse } from "../../models/data/notification/notification.response";
import type {
  IPaymentQueueRequest,
  IPaymentReviewRequest,
} from "../../models/data/payment/payment.request";
import type {
  IPaymentProofResponse,
  IPaymentQueueResponse,
} from "../../models/data/payment/payment.response";
import type {
  IBatchListRequest,
  IRegistrantListRequest,
} from "../../models/data/registrant/registrant.request";
import type {
  IBatchResponse,
  IRegistrantListItemResponse,
  IRegistrantListResponse,
} from "../../models/data/registrant/registrant.response";
import { staffSignInPath } from "../../routes/common/main.route";
import { callRpc, staffClient, toApiError } from "../../utils/supabase.utils";

/** How long a receipt link works; longer than the queue stays fresh. */
const RECEIPT_LINK_SECONDS = 60 * 60;

/** What staff_profile() returns. */
interface IStaffProfile {
  id: string;
  fullName: string;
  email: string;
  role: string;
  /** Module → none | view | edit, from the Roles matrix. */
  permissions: Record<string, string>;
}

/**
 * The staff profile in the portal account's shape, so the header and
 * everything reading the account store work unchanged. There is no HR
 * employee id, so the avatar shows initials.
 */
const toAccount = (profile: IStaffProfile): IAccountResponse => {
  const [firstName = "", ...rest] = profile.fullName.trim().split(/\s+/);
  return {
    id: 0,
    empId: "",
    name: profile.fullName,
    firstName,
    middleName: "",
    lastName: rest.join(" "),
    position: profile.role,
    email: profile.email,
    status: 1,
    tokenInfo: { token: "", refreshToken: "", expiration: 0, expiryDate: "" },
    useAccountStore: Object.entries(profile.permissions).map(([code, value]) => ({ code, value })),
  };
};

export const supabaseAdminApi = {
  staff: {
    /**
     * The signed-in staff member, or null with no Supabase session. Rejects
     * with 403 when the login's email isn't on the event team.
     */
    getAccount: async (): Promise<IAccountResponse | null> => {
      const { data } = await staffClient().auth.getSession();
      if (!data.session) return null;
      return toAccount(await callRpc<IStaffProfile>(staffClient(), "staff_profile"));
    },

    /** Emails a sign-in link back to the staff sign-in page. */
    sendSignInLink: async (email: string) => {
      const { error } = await staffClient().auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}${staffSignInPath}` },
      });
      if (error) throw toApiError(error, error.status);
    },

    signOut: async () => {
      await staffClient().auth.signOut({ scope: "local" });
    },
  },

  events: {
    getAll: () => callRpc<IEventResponse[]>(staffClient(), "admin_list_events"),
  },

  dashboard: {
    getSummary: ({ eventId }: IDashboardSummaryRequest) =>
      callRpc<IDashboardSummaryResponse>(staffClient(), "admin_dashboard_summary", { p_event_id: eventId }),
  },

  registrants: {
    getAll: (request: IRegistrantListRequest) =>
      callRpc<IRegistrantListResponse>(staffClient(), "admin_list_registrants", {
        p_event_id: request.eventId,
        p_status: request.status ?? null,
        p_search: request.search?.trim() || null,
        p_batches: request.batches?.length ? request.batches : null,
        p_page: request.page,
        p_page_size: request.pageSize,
      }),

    getBatches: ({ eventId }: IBatchListRequest) =>
      callRpc<IBatchResponse[]>(staffClient(), "admin_batch_counts", { p_event_id: eventId }),
  },

  payments: {
    getQueue: async (request: IPaymentQueueRequest): Promise<IPaymentQueueResponse> => {
      const queue = await callRpc<
        Omit<IPaymentQueueResponse, "items"> & { items: (IPaymentProofResponse & { proofPath?: string })[] }
      >(staffClient(), "admin_payment_queue", { p_event_id: request.eventId, p_method: request.method ?? null });

      // Receipts are private; staff see them through short-lived links.
      const paths = queue.items.flatMap((item) => (item.proofPath ? [item.proofPath] : []));
      const links = new Map<string, string>();
      if (paths.length) {
        const { data } = await staffClient()
          .storage.from("payment-proofs")
          .createSignedUrls(paths, RECEIPT_LINK_SECONDS);
        data?.forEach((link) => link.path && link.signedUrl && links.set(link.path, link.signedUrl));
      }

      return {
        ...queue,
        items: queue.items.map(({ proofPath, ...item }) => ({
          ...item,
          imageUrl: proofPath ? links.get(proofPath) : undefined,
        })),
      };
    },

    review: (request: IPaymentReviewRequest) =>
      callRpc<IRegistrantListItemResponse>(staffClient(), "admin_review_payment", {
        p_payment_id: request.proofId,
        p_decision: request.decision,
        p_note: request.note ?? null,
      }),
  },

  notifications: {
    getAll: () => callRpc<INotificationResponse[]>(staffClient(), "admin_notifications"),

    markAllRead: async () => {
      await callRpc<null>(staffClient(), "admin_mark_notifications_read");
    },
  },
};
