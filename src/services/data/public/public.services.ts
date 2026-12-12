import type {
  IDuplicateCheckRequest,
  IPaymentReportRequest,
  IRegistrationSubmitRequest,
  ISignInLinkRequest,
} from "../../../models/data/public/registration.request";
import type {
  IDuplicateCheckResponse,
  IMyRegistrationResponse,
  IRegistrationSubmitResponse,
  ISignInLinkResponse,
} from "../../../models/data/public/registration.response";
import type {
  IAnnouncementListResponse,
  IAnnouncementResponse,
} from "../../../models/data/public/announcement.response";
import type { IBatchRankingResponse } from "../../../models/data/public/batches.response";
import type { IFaqTopicResponse } from "../../../models/data/public/faqs.response";
import type { IProgramResponse } from "../../../models/data/public/program.response";
import type { IPublicSiteResponse } from "../../../models/data/public/site.response";
import type { ISponsorTierResponse } from "../../../models/data/public/sponsors.response";
import { hasSignInLinkInUrl, isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockPublicApi } from "../../mock/mock.public";
import { supabasePublicApi } from "../../supabase/supabase.public";

/**
 * The public site's calls: the public_* database functions on Supabase, or
 * the mock without it. The registrant's session token (not the staff login)
 * opens their own record.
 */
const api = isSupabaseConfigured ? supabasePublicApi : mockPublicApi;

const PublicServices = {
  getSite: (): Promise<IPublicSiteResponse> => api.getSite(),

  /** The event-day timeline, with each item’s live status. */
  getProgram: (): Promise<IProgramResponse> => api.getProgram(),

  /** Registrations and confirmed payments per batch, most first. */
  getBatchRanking: (): Promise<IBatchRankingResponse> => api.getBatchRanking(),

  /** Visible sponsors by tier, top tier first. */
  getSponsors: (): Promise<ISponsorTierResponse[]> => api.getSponsors(),

  /** Published questions by topic. */
  getFaqs: (): Promise<IFaqTopicResponse[]> => api.getFaqs(),

  /** Published announcements, newest first, with the categories to filter by. */
  getAnnouncements: (): Promise<IAnnouncementListResponse> => api.getAnnouncements(),

  /** One published announcement by its slug; 404 when there is none. */
  getAnnouncement: (slug: string): Promise<IAnnouncementResponse> => api.getAnnouncement(slug),

  checkDuplicate: (request: IDuplicateCheckRequest): Promise<IDuplicateCheckResponse> =>
    api.checkDuplicate(request),

  submit: (request: IRegistrationSubmitRequest): Promise<IRegistrationSubmitResponse> =>
    api.submit(request),

  /** Puts a receipt where staff can review it; answers with its storage path. */
  uploadReceipt: (file: File): Promise<{ path: string }> => api.uploadReceipt(file),

  sendSignInLink: (request: ISignInLinkRequest): Promise<ISignInLinkResponse> =>
    api.sendSignInLink(request),

  /** Whether this page load is an emailed Supabase sign-in link. Check before signInFromLink. */
  hasSignInLink: (): boolean => isSupabaseConfigured && hasSignInLinkInUrl(),

  /** Swaps the emailed link's login for a registration session token. */
  signInFromLink: (): Promise<string> => api.signInFromLink(),

  getMine: (token: string | null): Promise<IMyRegistrationResponse> => api.getMine(token),

  reportPayment: (token: string | null, payment: IPaymentReportRequest): Promise<IMyRegistrationResponse> =>
    api.reportPayment(token, payment),

  resendPass: (token: string | null): Promise<{ maskedEmail: string }> => api.resendPass(token),

  cancel: (token: string | null): Promise<{ cancelled: boolean }> => api.cancel(token),
};

export default PublicServices;
