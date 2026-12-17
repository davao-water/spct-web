import type { ISpctPage, ISpctResult } from "../../../models/data/spct/spct.common.model";
import type { IRegistrationRequest } from "../../../models/data/spct/spct.public.request";
import type { IRegistrationResponse } from "../../../models/data/spct/spct.public.response";
import type {
  IAttendeeListRequest, ICheckInRequest, IResolveDuplicateRequest, IWalkInRequest,
} from "../../../models/data/spct/spct.staff.request";
import type {
  IArrivalRow, IAttendeeDetailsResponse, IAttendeeRow, IAttendeeSummaryResponse, ICapturedMail, ICheckInResponse, IDashboardResponse, IDuplicateRow,
  IStaffProfileResponse, IStation, IWalkInResponse,
} from "../../../models/data/spct/spct.staff.response";
import { spctApi, withKey } from "../../../utils/spct.http.utils";

/** Staff operations through the gateway. Every one is checked again on the server; hiding a button is only a courtesy. */
export const SpctStaffServices = {
  /** Exchanges a Supabase access token (after MFA) for the staff session cookie. */
  login: (accessToken: string, key: string) =>
    spctApi.post("/staff/login", null, { headers: { Authorization: `Bearer ${accessToken}`, "Idempotency-Key": key } }).then((r) => r.data),
  /** Local PGlite rehearsal only. */
  rehearsalLogin: () => spctApi.post("/dev/login", {}).then((r) => r.data),
  capturedMail: () => spctApi.get<ISpctPage<ICapturedMail>>("/dev/mail").then((r) => r.data.items),
  logout: () => spctApi.post("/logout", {}).then((r) => r.data),
  profile: () => spctApi.get<ISpctResult<IStaffProfileResponse>>("/profile").then((r) => r.data.data),
  dashboard: () => spctApi.get<ISpctResult<IDashboardResponse>>("/dashboard").then((r) => r.data.data),
  attendees: (params: IAttendeeListRequest) => spctApi.get<ISpctPage<IAttendeeRow>>("/attendees", { params }).then((r) => r.data),
  /** A batch coordinator gets the summary shape. */
  attendee: (id: string) => spctApi.get<ISpctResult<IAttendeeDetailsResponse | IAttendeeSummaryResponse>>(`/attendees/${id}`).then((r) => r.data),
  register: (body: IRegistrationRequest, key: string) =>
    spctApi.post<ISpctResult<IRegistrationResponse & { attendeeIds: string[] }>>("/attendees", body, withKey(key)).then((r) => r.data),
  reissuePass: (id: string, key: string) => spctApi.post(`/attendees/${id}/passes`, {}, withKey(key)).then((r) => r.data),
  duplicates: () => spctApi.get<ISpctPage<IDuplicateRow>>("/duplicates").then((r) => r.data),
  resolveDuplicate: (id: string, body: IResolveDuplicateRequest, key: string) =>
    spctApi.post(`/duplicates/${id}/resolve`, body, withKey(key)).then((r) => r.data),
  stations: () => spctApi.get<ISpctPage<IStation>>("/stations").then((r) => r.data.items),
  checkIn: (body: ICheckInRequest, key: string) =>
    spctApi.post<ISpctResult<ICheckInResponse>>("/attendance", body, withKey(key)).then((r) => r.data),
  undoCheckIn: (attendanceId: string, reason: string, key: string) =>
    spctApi.post(`/attendance/${attendanceId}/void`, { reason }, withKey(key)).then((r) => r.data),
  arrivals: (params: { page: number; pageSize: 10 | 20 | 50 | 100; stationId?: string }) =>
    spctApi.get<ISpctPage<IArrivalRow>>("/attendance", { params }).then((r) => r.data),
  walkIn: (body: IWalkInRequest, key: string) =>
    spctApi.post<ISpctResult<IWalkInResponse>>("/walk-ins", body, withKey(key)).then((r) => r.data),
};
