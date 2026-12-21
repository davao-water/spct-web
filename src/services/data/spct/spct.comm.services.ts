import type { ISpctPage, ISpctResult } from "../../../models/data/spct/spct.common.model";
import type {
  IApproveRequest, ICampaignListRequest, ICampaignRequest, ICancelCampaignRequest, IDeliveryListRequest, ITemplateUpdateRequest,
} from "../../../models/data/spct/spct.comm.request";
import type {
  IApproveResult, ICampaignDetail, ICampaignPage, ICampaignPreview, IDelivery, ITemplate,
} from "../../../models/data/spct/spct.comm.response";
import { spctApi, withKey, withKeyAndVersion } from "../../../utils/spct.http.utils";

/**
 * Communications: templates, messages (campaigns) and the delivery log. The browser only drafts,
 * reviews, approves and cancels; a background worker sends. Versioned writes send If-Match.
 */
export const SpctCommServices = {
  templates: () => spctApi.get<ISpctPage<ITemplate>>("/templates").then((r) => r.data),
  updateTemplate: (id: string, body: ITemplateUpdateRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<{ kind: string }>>(`/templates/${id}`, body, withKeyAndVersion(key, version)).then((r) => r.data),

  campaigns: (params: ICampaignListRequest) => spctApi.get<ICampaignPage>("/campaigns", { params }).then((r) => r.data),
  /** The Result whole: its id, version and status sit beside `data`. */
  campaign: (id: string) => spctApi.get<ISpctResult<ICampaignDetail>>(`/campaigns/${id}`).then((r) => r.data),
  createCampaign: (body: ICampaignRequest, key: string) =>
    spctApi.post<ISpctResult<{ subject: string }>>("/campaigns", body, withKey(key)).then((r) => r.data),
  updateCampaign: (id: string, body: ICampaignRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<{ subject: string }>>(`/campaigns/${id}`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  /** Who a draft reaches right now. Its version is the one approving must name. */
  preview: (id: string) => spctApi.get<ISpctResult<ICampaignPreview>>(`/campaigns/${id}/preview`).then((r) => r.data),
  /** 409 `audience_changed` when anything differs from the reviewed digest: review again. */
  approve: (id: string, body: IApproveRequest, version: number, key: string) =>
    spctApi.post<ISpctResult<IApproveResult>>(`/campaigns/${id}/approve`, body, withKeyAndVersion(key, version)).then((r) => r.data),
  /** 409 `already_sent` when no copy is left to stop. */
  cancel: (id: string, body: ICancelCampaignRequest, version: number, key: string) =>
    spctApi.post<ISpctResult<{ stopped: number }>>(`/campaigns/${id}/cancel`, body, withKeyAndVersion(key, version)).then((r) => r.data),

  deliveries: (params: IDeliveryListRequest) => spctApi.get<ISpctPage<IDelivery>>("/deliveries", { params }).then((r) => r.data),
};
