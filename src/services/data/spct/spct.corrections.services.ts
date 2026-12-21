import type { ICorrectNameRequest, ICorrectionReasonRequest } from "../../../models/data/spct/spct.corrections.request";
import type {
  ICancelAttendeeResponse,
  ICorrectNameResponse,
  IRestoreAttendeeResponse,
} from "../../../models/data/spct/spct.corrections.response";
import { spctApi, withKeyAndVersion } from "../../../utils/spct.http.utils";

/**
 * Staff corrections to one person. Each needs `edit` and the version the operator was looking at
 * (If-Match); the server checks both again and audits who and why.
 */
export const SpctCorrectionServices = {
  correctName: (id: string, body: ICorrectNameRequest, version: number, key: string) =>
    spctApi.patch<ICorrectNameResponse>(`/attendees/${id}`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  cancel: (id: string, body: ICorrectionReasonRequest, version: number, key: string) =>
    spctApi.post<ICancelAttendeeResponse>(`/attendees/${id}/cancel`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  restore: (id: string, body: ICorrectionReasonRequest, version: number, key: string) =>
    spctApi.post<IRestoreAttendeeResponse>(`/attendees/${id}/restore`, body, withKeyAndVersion(key, version)).then((r) => r.data),
};
