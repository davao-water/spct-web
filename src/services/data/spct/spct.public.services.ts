import type { ISpctPage, ISpctResult, IPersonName } from "../../../models/data/spct/spct.common.model";
import type { ICodeRequest, IReasonRequest, IRegistrationRequest, IVerifyRequest } from "../../../models/data/spct/spct.public.request";
import type {
  IBatchTotal, IEventHomeResponse, IMyRegistrationResponse, IPassResponse, IRegistrationResponse,
} from "../../../models/data/spct/spct.public.response";
import type { IPublicContentResponse } from "../../../models/data/spct/spct.content.public.response";
import { spctApi, withKey } from "../../../utils/spct.http.utils";

/** The public site and My Registration, through the gateway. Writes take the caller's Idempotency-Key. */
export const SpctPublicServices = {
  eventHome: () => spctApi.get<ISpctResult<IEventHomeResponse>>("/public").then((r) => r.data.data),
  batchTotals: () => spctApi.get<ISpctPage<IBatchTotal>>("/public/batches").then((r) => r.data.items),
  /** The published website content (announcements, program, sponsors, FAQs…), by section. */
  content: () => spctApi.get<ISpctResult<IPublicContentResponse>>("/public/content").then((r) => r.data.data),
  register: (body: IRegistrationRequest, key: string) =>
    spctApi.post<ISpctResult<IRegistrationResponse>>("/registrations", body, withKey(key)).then((r) => r.data),
  requestCode: (body: ICodeRequest, key: string) =>
    spctApi.post<ISpctResult<{ challengeId: string }>>("/access/request", body, withKey(key)).then((r) => r.data.data),
  verifyCode: (body: IVerifyRequest, key: string) =>
    spctApi.post<ISpctResult<{ verified: true }>>("/access/verify", body, withKey(key)).then((r) => r.data.data),
  mine: () => spctApi.get<ISpctResult<IMyRegistrationResponse>>("/mine").then((r) => r.data.data),
  pass: (attendeeId: string) =>
    spctApi.get<ISpctResult<IPassResponse>>(`/mine/attendees/${attendeeId}/pass`).then((r) => r.data.data),
  addClassmate: (body: IPersonName, key: string) =>
    spctApi.post<ISpctResult<{ status: string }>>("/mine/classmates", body, withKey(key)).then((r) => r.data),
  cancelAttendee: (attendeeId: string, body: IReasonRequest, key: string) =>
    spctApi.post(`/mine/attendees/${attendeeId}/cancel`, body, withKey(key)).then((r) => r.data),
  logout: () => spctApi.post("/logout", {}).then((r) => r.data),
};
