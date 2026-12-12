import { message } from "antd";
import type { IStatusTone } from "../../components/common/status/StatusPill";
import type { IEventStatus } from "../../models/data/event/event.response";
import type {
  IAccessLevel,
  IPermissionModule,
  IRegistrationStatus,
  IStaffStatus,
} from "../../models/data/settings/settings.response";
import { useUploadLogo } from "../data/settings/settings.hook";
import { showCmsError } from "../cms/cms.common.hook";

export { showCmsError as showSettingsError, useCmsThemeVars as useSettingsThemeVars } from "../cms/cms.common.hook";

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The Roles matrix's columns, in the design's order. */
export const PERMISSION_MODULES: { key: IPermissionModule; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "registrants", label: "Registrants" },
  { key: "payments", label: "Payments" },
  { key: "checkin", label: "Check-In" },
  { key: "raffle", label: "Raffle" },
  { key: "content", label: "Content" },
  { key: "reports", label: "Reports" },
  { key: "exports", label: "Exports" },
  { key: "system", label: "System" },
];

export const ACCESS_LEVELS: { value: IAccessLevel; label: string }[] = [
  { value: "none", label: "None" },
  { value: "view", label: "View" },
  { value: "edit", label: "Edit" },
];

export const STAFF_STATUSES: Record<IStaffStatus, { label: string; tone: IStatusTone }> = {
  active: { label: "Active", tone: "success" },
  invited: { label: "Invited", tone: "warning" },
  disabled: { label: "Disabled", tone: "neutral" },
};

export const REGISTRATION_STATUSES: { value: IRegistrationStatus; label: string; tone: IStatusTone }[] = [
  { value: "open", label: "Open", tone: "success" },
  { value: "paused", label: "Paused", tone: "warning" },
  { value: "closed", label: "Closed", tone: "neutral" },
];

export const EVENT_STATUSES: Record<IEventStatus, { label: string; tone: IStatusTone }> = {
  live: { label: "Current", tone: "success" },
  upcoming: { label: "Draft", tone: "warning" },
  closed: { label: "Archived", tone: "neutral" },
};

// ─── Audit log wording ───────────────────────────────────────────────────────

/** Actions that read as their own sentence, whatever the record. */
const OWN_WORDS: Record<string, string> = {
  dismissed_duplicate: "Dismissed possible duplicate",
  rejected_payment: "Rejected payment",
  approved_payment: "Approved payment",
  override_check_in: "Overrode check-in",
  redrew_prize: "Redrew prize",
  set_current: "Made current event",
  exported: "Exported",
};

/** What a record type is called in a sentence: "Published announcement". */
const RECORD_NOUNS: Record<string, string> = {
  announcements: "announcement",
  homepage_settings: "homepage",
  program_items: "program item",
  sponsors: "sponsor",
  sponsor_tiers: "sponsor tier",
  faqs: "FAQ",
  faq_topics: "FAQ topic",
  gallery_albums: "album",
  gallery_photos: "photo",
  events: "event",
  registration_settings: "registration window",
  registration_types: "registration type",
  payment_methods: "payment method",
  staff_users: "team member",
  roles: "role",
  registrants: "registrant",
  payments: "payment",
  check_ins: "check-in",
  raffle_draws: "raffle draw",
  raffle_prizes: "raffle prize",
};

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).replace(/_/g, " ");

export const recordNoun = (recordType: string) => RECORD_NOUNS[recordType] ?? recordType.replace(/_/g, " ");

export const auditActionLabel = (action: string, recordType?: string) => {
  if (OWN_WORDS[action]) return OWN_WORDS[action];
  if (action.includes("_") || !recordType) return sentence(action);
  return `${sentence(action)} ${recordNoun(recordType)}`;
};

// ─── Logo upload ─────────────────────────────────────────────────────────────

/** Biggest logo staff may upload; the public site serves it to every visitor. */
const MAX_LOGO_MB = 4;

/** Uploads a picked logo straight away and hands back its stored path with a preview URL. */
export const useLogoField = (onChange: (logo?: { path: string; url: string }) => void) => {
  const upload = useUploadLogo();

  const pick = (file: File) => {
    if (!/^image\/(jpeg|png|webp|svg\+xml)$/.test(file.type)) {
      message.error("Use a PNG, JPG, WebP or SVG image.");
      return;
    }
    if (file.size > MAX_LOGO_MB * 1024 * 1024) {
      message.error(`Use an image under ${MAX_LOGO_MB} MB.`);
      return;
    }
    upload.mutate(file, {
      onSuccess: (path) => onChange({ path, url: URL.createObjectURL(file) }),
      onError: showCmsError,
    });
  };

  return { isUploading: upload.isPending, pick, remove: () => onChange(undefined) };
};
