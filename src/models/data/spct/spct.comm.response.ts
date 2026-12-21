import type { ISpctPage } from "./spct.common.model";
import type { CommKind, ICommAudience } from "./spct.comm.request";

export interface ITemplate {
  id: string;
  kind: CommKind;
  subject: string;
  body: string;
  version: number;
}

/** Derived on the server from the stored state, the send time and the copies still waiting. */
export type CampaignStatus = "draft" | "scheduled" | "sending" | "sent" | "cancelled";

export type DeliveryStatus = "queued" | "sending" | "sent" | "skipped" | "failed" | "cancelled" | "bounced" | "blocked" | "spam" | "unsubscribed";

/** Copies per delivery state ("sent": 12, "skipped": 3). */
export type DeliveryCounts = Partial<Record<DeliveryStatus, number>>;

/** A row of GET /campaigns. */
export interface ICampaignRow {
  id: string;
  version: number;
  kind?: CommKind;
  subject: string;
  audience: ICommAudience;
  attachPass: boolean;
  status: CampaignStatus;
  sendAt?: string;
  createdAt: string;
  createdBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  cancelledAt?: string;
  cancelReason?: string;
  counts: DeliveryCounts;
}

/** GET /campaigns: the page, plus how many messages are in each status (unfiltered). */
export interface ICampaignPage extends ISpctPage<ICampaignRow> {
  counts: Record<CampaignStatus, number>;
}

/** GET /campaigns/{id} (`data`; id, version and status sit on the Result). */
export interface ICampaignDetail {
  kind?: CommKind;
  subject: string;
  body: string;
  audience: ICommAudience;
  attachPass: boolean;
  sendAt?: string;
  createdAt?: string;
  createdBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  counts: DeliveryCounts;
}

/** One person the audience resolved to. `reason` set: they won't get this message, and why. */
export interface IPreviewRecipient {
  attendeeId: string;
  name: string;
  batch: number;
  /** Masked ("a•••@example.org") unless the reviewer may see contact details. */
  address?: string;
  /** The address is the registering contact's, not the person's own. */
  viaGroup: boolean;
  reason?: string;
}

/** The first eligible person's personalized copy. */
export interface IPreviewSample {
  to: string;
  subject: string;
  text: string;
  pass: boolean;
}

/** GET /campaigns/{id}/preview (`data`). Approving must quote `digest` back. */
export interface ICampaignPreview {
  digest: string;
  eligible: number;
  excluded: number;
  recipients: IPreviewRecipient[];
  sample?: IPreviewSample;
}

export interface IApproveResult {
  queued: number;
  skipped: number;
  sendAt: string;
}

/** A row of GET /deliveries: one person's copy of one message. */
export interface IDelivery {
  id: string;
  campaignId: string;
  subject: string;
  recipient?: string;
  batch?: number;
  /** Masked unless the viewer may see contact details. */
  address?: string;
  status: DeliveryStatus;
  reason?: string;
  attempts: number;
  providerRef?: string;
  sentAt?: string;
  createdAt: string;
  updatedAt?: string;
  approvedBy?: string;
}
