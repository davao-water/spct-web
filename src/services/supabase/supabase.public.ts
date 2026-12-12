/**
 * The public site's calls against Supabase: the public_* database functions
 * (supabase/05_frontend_api.sql), receipt uploads to the payment-proofs
 * bucket, and Supabase email login for the My Registration link. Same shapes
 * as the mock (mock.public.ts).
 */
import type {
  IDuplicateCheckRequest,
  IPaymentReportRequest,
  IRegistrationSubmitRequest,
  ISignInLinkRequest,
} from "../../models/data/public/registration.request";
import type {
  IDuplicateCheckResponse,
  IMyRegistrationResponse,
  IRegistrationSubmitResponse,
  ISignInLinkResponse,
} from "../../models/data/public/registration.response";
import type {
  IAnnouncementListResponse,
  IAnnouncementResponse,
  IAnnouncementSummaryResponse,
} from "../../models/data/public/announcement.response";
import type { IBatchRankingResponse } from "../../models/data/public/batches.response";
import type { IFaqTopicResponse } from "../../models/data/public/faqs.response";
import type { IProgramResponse } from "../../models/data/public/program.response";
import type { IPublicSiteResponse } from "../../models/data/public/site.response";
import type { ISponsorTierResponse } from "../../models/data/public/sponsors.response";
import { myRegistrationRecordPath } from "../../routes/common/main.route";
import { callRpc, publicFileUrl, registrantClient, toApiError } from "../../utils/supabase.utils";

/** Supabase's default for an emailed link (Auth → Email OTP expiration). */
const LINK_VALID_MINUTES = 60;

const RECEIPT_BUCKET = "payment-proofs";

const maskEmail = (email: string) => {
  const [name, domain] = email.split("@");
  return `${name.charAt(0)}••••@${domain ?? ""}`;
};

/** Emails a Supabase sign-in link that comes back to My Registration. */
const emailSignInLink = async (email: string) => {
  const { error } = await registrantClient().auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${window.location.origin}${myRegistrationRecordPath}`,
      // Registrants aren't Supabase users until their first link.
      shouldCreateUser: true,
    },
  });
  if (error) throw toApiError(error, error.status);
};

const toPayment = (payment: IPaymentReportRequest) => ({
  method: payment.method,
  reference: payment.reference,
  paidOn: payment.paidOn,
  amount: payment.amount,
  proofPath: payment.receiptPath,
});

/** Cover images are stored as "bucket/path". */
const withCover = <T extends IAnnouncementSummaryResponse>(item: T): T => ({
  ...item,
  coverUrl: publicFileUrl(item.coverUrl),
});

export const supabasePublicApi = {
  getSite: async (): Promise<IPublicSiteResponse> => {
    const site = await callRpc<IPublicSiteResponse>(registrantClient(), "public_site");
    const hostLogo = publicFileUrl(site.host?.logoUrl);
    return {
      ...site,
      // The hero shows the host batch with its logo, so without one it's left out.
      host: site.host && hostLogo ? { ...site.host, logoUrl: hostLogo } : undefined,
      payTo: site.payTo.map((p) => ({ ...p, imageUrl: publicFileUrl(p.imageUrl) })),
      sponsors: site.sponsors.map((s) => ({ ...s, logoUrl: publicFileUrl(s.logoUrl) })),
    };
  },

  // The info pages: supabase/07_public_pages.sql.
  getProgram: (): Promise<IProgramResponse> => callRpc<IProgramResponse>(registrantClient(), "public_program"),

  getBatchRanking: (): Promise<IBatchRankingResponse> =>
    callRpc<IBatchRankingResponse>(registrantClient(), "public_batch_ranking"),

  getSponsors: async (): Promise<ISponsorTierResponse[]> => {
    const tiers = await callRpc<ISponsorTierResponse[]>(registrantClient(), "public_sponsors");
    return tiers.map((tier) => ({
      ...tier,
      sponsors: tier.sponsors.map((s) => ({ ...s, logoUrl: publicFileUrl(s.logoUrl) })),
    }));
  },

  getFaqs: (): Promise<IFaqTopicResponse[]> => callRpc<IFaqTopicResponse[]>(registrantClient(), "public_faqs"),

  getAnnouncements: async (): Promise<IAnnouncementListResponse> => {
    const list = await callRpc<IAnnouncementListResponse>(registrantClient(), "public_announcements");
    return { ...list, items: list.items.map(withCover) };
  },

  getAnnouncement: async (slug: string): Promise<IAnnouncementResponse> => {
    const item = await callRpc<IAnnouncementResponse>(registrantClient(), "public_announcement", { p_slug: slug });
    return { ...withCover(item), more: item.more.map(withCover) };
  },

  checkDuplicate: ({ eventId, email }: IDuplicateCheckRequest) =>
    callRpc<IDuplicateCheckResponse>(registrantClient(), "public_check_duplicate", {
      p_event_id: eventId,
      p_email: email,
    }),

  submit: (request: IRegistrationSubmitRequest) =>
    callRpc<IRegistrationSubmitResponse>(registrantClient(), "public_submit_registration", {
      p: { ...request, payment: request.payment && toPayment(request.payment) },
    }),

  /** Anyone may add a receipt under incoming/; only payments staff can open it. */
  uploadReceipt: async (file: File) => {
    const name = file.name.replace(/[^\w.-]+/g, "_").slice(-80) || "receipt";
    const path = `incoming/${crypto.randomUUID()}/${name}`;
    const { error } = await registrantClient()
      .storage.from(RECEIPT_BUCKET)
      .upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (error) throw toApiError({ message: `Couldn't upload the receipt: ${error.message}` }, 400);
    return { path };
  },

  // Sent whether or not the address registered, so the form can't be used to
  // find out who did; opening the link says so if there's no registration.
  sendSignInLink: async ({ email }: ISignInLinkRequest): Promise<ISignInLinkResponse> => {
    const address = email.trim();
    await emailSignInLink(address);
    return { maskedEmail: maskEmail(address), validMinutes: LINK_VALID_MINUTES };
  },

  /**
   * The emailed link lands with a Supabase login in the address bar; that
   * login is swapped for a registration session and signed out again, so the
   * public site goes on as anonymous.
   */
  signInFromLink: async (): Promise<string> => {
    const auth = registrantClient().auth;
    const { data, error } = await auth.getSession();
    if (error || !data.session) {
      throw toApiError({ message: "Your sign-in link has expired. Ask for a new one." }, 401);
    }
    try {
      const result = await callRpc<{ accessToken: string }>(registrantClient(), "public_session_from_login");
      return result.accessToken;
    } finally {
      await auth.signOut({ scope: "local" });
    }
  },

  getMine: (token: string | null) =>
    callRpc<IMyRegistrationResponse>(registrantClient(), "public_my_registration", { p_token: token ?? "" }),

  reportPayment: (token: string | null, payment: IPaymentReportRequest) =>
    callRpc<IMyRegistrationResponse>(registrantClient(), "public_report_payment", {
      p_token: token ?? "",
      p_payment: toPayment(payment),
    }),

  /** Emails a fresh link to the record, where the pass is. */
  resendPass: async (token: string | null) => {
    const { email, maskedEmail } = await callRpc<{ email: string; maskedEmail: string }>(
      registrantClient(),
      "public_pass_email",
      { p_token: token ?? "" },
    );
    await emailSignInLink(email);
    return { maskedEmail };
  },

  cancel: (token: string | null) =>
    callRpc<{ cancelled: boolean }>(registrantClient(), "public_cancel_registration", { p_token: token ?? "" }),
};
