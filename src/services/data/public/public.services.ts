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
import type { IPublicSiteResponse } from "../../../models/data/public/site.response";
import { mockPublicApi } from "../../mock/mock.public";

/**
 * The public site's calls. Mocked until the API exists. The real calls will be
 * plain axios on a client without the staff bearer token, sending the
 * registrant's session token instead:
 * - `GET  public/site`
 * - `POST public/registrations/duplicate-check`
 * - `POST public/registrations`
 * - `POST public/sign-in-link`
 * - `GET  public/me`, `POST public/me/payment`, `POST public/me/pass/resend`,
 *   `DELETE public/me`
 */
const PublicServices = {
  getSite: (): Promise<IPublicSiteResponse> => mockPublicApi.getSite(),

  checkDuplicate: (request: IDuplicateCheckRequest): Promise<IDuplicateCheckResponse> =>
    mockPublicApi.checkDuplicate(request),

  submit: (request: IRegistrationSubmitRequest): Promise<IRegistrationSubmitResponse> =>
    mockPublicApi.submit(request),

  sendSignInLink: (request: ISignInLinkRequest): Promise<ISignInLinkResponse> =>
    mockPublicApi.sendSignInLink(request),

  getMine: (token: string | null): Promise<IMyRegistrationResponse> =>
    mockPublicApi.getMine(token),

  reportPayment: (token: string | null, payment: IPaymentReportRequest): Promise<IMyRegistrationResponse> =>
    mockPublicApi.reportPayment(token, payment),

  resendPass: (token: string | null): Promise<{ maskedEmail: string }> =>
    mockPublicApi.resendPass(token),

  cancel: (token: string | null): Promise<{ cancelled: boolean }> => mockPublicApi.cancel(token),
};

export default PublicServices;
