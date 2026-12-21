/** The seven message templates; a message drafted from one is checked by that kind's rules. */
export type CommKind = "invitation" | "registration" | "qr" | "pickup" | "payment" | "raffle" | "update";

export type CommAudienceKind = "all" | "awaiting" | "checked_in" | "unpaid" | "ready" | "winners" | "individual";

/** `batch` narrows any group audience; `attendeeId` is only for "individual". */
export interface ICommAudience {
  kind: CommAudienceKind;
  batch?: number;
  attendeeId?: string;
}

/** POST /campaigns and PATCH /campaigns/{id} (drafts only). */
export interface ICampaignRequest {
  subject: string;
  body: string;
  audience: ICommAudience;
  attachPass: boolean;
  /** ISO with its offset; left out to send as soon as it's approved. */
  sendAt?: string;
  template?: CommKind;
}

export interface ICampaignListRequest {
  page: number;
  pageSize: 10 | 20 | 50 | 100;
  status?: "draft" | "scheduled" | "sending" | "sent" | "cancelled";
  q?: string;
}

export interface IDeliveryListRequest {
  page: number;
  pageSize: 10 | 20 | 50 | 100;
  campaign?: string;
  status?: string;
  q?: string;
}

export interface ITemplateUpdateRequest {
  subject: string;
  body: string;
}

/** Approving quotes back the digest of the review the operator saw. */
export interface IApproveRequest {
  previewDigest: string;
}

export interface ICancelCampaignRequest {
  reason: string;
}
