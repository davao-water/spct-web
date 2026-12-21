import type { ISpctResult } from "../../../models/data/spct/spct.common.model";
import type {
  IContentArchiveRequest, IContentListRequest, IContentPublishRequest, IContentWriteRequest,
} from "../../../models/data/spct/spct.content.request";
import type {
  IContentDetail, IContentDraftResult, IContentListResponse, IContentPreview, IContentPublishResult,
} from "../../../models/data/spct/spct.content.response";
import { spctApi, withKey, withKeyAndVersion } from "../../../utils/spct.http.utils";

/**
 * Website content. Every change is a new revision: drafts, then publish now or on a schedule.
 * Writes on an entry send If-Match with the entry's version; a 412 means someone else changed it.
 */
export const SpctContentServices = {
  list: (params: IContentListRequest) => spctApi.get<IContentListResponse>("/content", { params }).then((r) => r.data),
  /** The entry with every revision, newest first; `version` is the entry's. */
  item: (id: string) => spctApi.get<ISpctResult<IContentDetail>>(`/content/${id}`).then((r) => r.data),
  preview: (id: string, revision: number) =>
    spctApi.get<ISpctResult<IContentPreview>>(`/content/${id}/preview`, { params: { revision } }).then((r) => r.data.data),
  create: (body: IContentWriteRequest, key: string) =>
    spctApi.post<ISpctResult<IContentDraftResult>>("/content", body, withKey(key)).then((r) => r.data),
  /** A new draft revision, or only a move when the payload is the newest revision's unchanged (status "moved"). */
  revise: (id: string, body: IContentWriteRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<IContentDraftResult>>(`/content/${id}`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  publish: (id: string, body: IContentPublishRequest, version: number, key: string) =>
    spctApi.post<ISpctResult<IContentPublishResult>>(`/content/${id}/publish`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  archive: (id: string, body: IContentArchiveRequest, version: number, key: string) =>
    spctApi.post<ISpctResult<{ archived: boolean }>>(`/content/${id}/archive`, body, withKeyAndVersion(key, version)).then((r) => r.data),
};
