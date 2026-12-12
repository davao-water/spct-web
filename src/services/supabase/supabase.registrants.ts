/**
 * The staff Registrants and Payments screens against Supabase: the functions
 * in supabase/09_admin_registrants.sql. Same shapes as the mock
 * (mock.registrants.ts).
 */
import type {
  IPaymentRecordRequest,
  IPaymentRefundRequest,
  IPaymentRowsRequest,
  IPaymentWaiveRequest,
} from "../../models/data/payment/payment.request";
import type {
  IPaymentRecordResponse,
  IPaymentRowsResponse,
} from "../../models/data/payment/payment.response";
import type {
  IBatchStatsRequest,
  IGuestRowsRequest,
  IGuestSaveRequest,
  IRegistrantNoteRequest,
  IRegistrantRowsRequest,
  IRegistrantSaveRequest,
  IRegistrantStatusRequest,
} from "../../models/data/registrant/registrant.request";
import type {
  IBatchStatsResponse,
  IGuestResponse,
  IGuestRowsResponse,
  IRegistrantDetailResponse,
  IRegistrantRowsResponse,
  IRegistrantTypeOptionResponse,
} from "../../models/data/registrant/registrant.response";
import { callRpc, staffClient } from "../../utils/supabase.utils";

/** How long a receipt link on a registrant's record works. */
const RECEIPT_LINK_SECONDS = 60 * 60;

const rpc = <T>(fn: string, args?: Record<string, unknown>) => callRpc<T>(staffClient(), fn, args);

type IRawPayment = IPaymentRecordResponse & { proofPath?: string };
type IRawDetail = Omit<IRegistrantDetailResponse, "payments"> & { payments: IRawPayment[] };
type IRawPaymentRows = Omit<IPaymentRowsResponse, "items"> & { items: IRawPayment[] };

/** Receipts are private; staff open them through short-lived links. */
const withProofLinks = async (detail: IRawDetail): Promise<IRegistrantDetailResponse> => {
  const paths = detail.payments.flatMap((p) => (p.proofPath ? [p.proofPath] : []));
  const links = new Map<string, string>();
  if (paths.length) {
    const { data } = await staffClient().storage.from("payment-proofs").createSignedUrls(paths, RECEIPT_LINK_SECONDS);
    data?.forEach((link) => link.path && link.signedUrl && links.set(link.path, link.signedUrl));
  }
  return {
    ...detail,
    payments: detail.payments.map(({ proofPath, ...payment }) => ({
      ...payment,
      proofUrl: proofPath ? links.get(proofPath) : undefined,
    })),
  };
};

const detail = async (fn: string, args: Record<string, unknown>) => withProofLinks(await rpc<IRawDetail>(fn, args));

/** The list doesn't open receipts, so their paths are dropped. */
const withoutPaths = (rows: IRawPaymentRows): IPaymentRowsResponse => ({
  ...rows,
  items: rows.items.map((raw) => {
    const payment = { ...raw };
    delete payment.proofPath;
    return payment;
  }),
});

export const supabaseRegistrantsApi = {
  registrants: {
    getRows: (request: IRegistrantRowsRequest) => rpc<IRegistrantRowsResponse>("admin_registrant_rows", { p: request }),
    get: (id: string) => detail("admin_registrant", { p_id: id }),
    getTypes: (eventId: string) =>
      rpc<IRegistrantTypeOptionResponse[]>("admin_registration_types", { p_event_id: eventId }),
    save: (request: IRegistrantSaveRequest) => detail("admin_save_registrant", { p: request }),
    setStatus: ({ id, status, reason }: IRegistrantStatusRequest) =>
      detail("admin_set_registration_status", { p_id: id, p_status: status, p_reason: reason ?? null }),
    remove: (id: string) => rpc<null>("admin_delete_registrant", { p_id: id }),
    addNote: ({ registrantId, note }: IRegistrantNoteRequest) =>
      detail("admin_add_registrant_note", { p_id: registrantId, p_note: note }),
    getBatchStats: ({ eventId, department }: IBatchStatsRequest) =>
      rpc<IBatchStatsResponse>("admin_batch_stats", { p_event_id: eventId, p_department: department ?? null }),
  },

  guests: {
    getRows: (request: IGuestRowsRequest) => rpc<IGuestRowsResponse>("admin_guest_rows", { p: request }),
    save: (request: IGuestSaveRequest) => rpc<IGuestResponse>("admin_save_guest", { p: request }),
    remove: (id: string) => rpc<null>("admin_delete_guest", { p_id: id }),
  },

  payments: {
    getRows: async (request: IPaymentRowsRequest) =>
      withoutPaths(await rpc<IRawPaymentRows>("admin_payment_rows", { p: request })),
    record: (request: IPaymentRecordRequest) => detail("admin_record_payment", { p: request }),
    waive: ({ registrantId, reason }: IPaymentWaiveRequest) =>
      detail("admin_waive_payment", { p_registrant_id: registrantId, p_reason: reason }),
    refund: ({ paymentId, completed, reason }: IPaymentRefundRequest) =>
      detail("admin_refund_payment", { p_payment_id: paymentId, p_completed: completed, p_reason: reason ?? null }),
  },
};
