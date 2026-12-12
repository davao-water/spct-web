/**
 * The mock's System Settings: event details, the registration window, fees
 * and payment methods, the team, the Roles matrix, the audit log and the
 * events list — the same rows as supabase/02_seed_data.sql, moved onto the
 * mock's May 2027 event. The public mock (mock.public.ts) reads the event
 * details, fees and payment methods from here, so a change shows on the
 * public site until reload.
 */
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import type { IStoredImage } from "../../models/data/cms/cms.response";
import type { IEventResponse } from "../../models/data/event/event.response";
import type { IPayToResponse, IRegistrationTypeResponse } from "../../models/data/public/site.response";
import type {
  IAuditLogRequest,
  IEventCreateRequest,
  IEventSettingsSaveRequest,
  IPaymentMethodSaveRequest,
  IRegistrationSettingsSaveRequest,
  IRegistrationTypeSaveRequest,
  IRoleSaveRequest,
  IStaffSaveRequest,
  IStaffStatusRequest,
} from "../../models/data/settings/settings.request";
import type {
  IAdminEventResponse,
  IAuditLogItemResponse,
  IAuditLogResponse,
  IEventSettingsResponse,
  IPaymentMethodSetting,
  IPermissionMatrix,
  IRegistrationSettingsResponse,
  IRegistrationTypeSetting,
  IRoleResponse,
  IStaffUserResponse,
} from "../../models/data/settings/settings.response";
import { formatPeso } from "../../utils/format.utils";
import { homepageOf } from "./mock.cms";
import { events, registrants } from "./mock.db";
import { mockError, mockResponse } from "./mock.utils";

const LIVE = "1";
const MINUTE = 60_000;

let lastId = 2000;
const nextId = () => String(++lastId);
const now = () => new Date().toISOString();
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const notFound = (what: string) => mockError(404, `That ${what} no longer exists.`);
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A row without the keys only the store needs. */
const omit = <T extends object, K extends keyof T>(row: T, ...keys: K[]): Omit<T, K> => {
  const copy = { ...row };
  keys.forEach((key) => delete copy[key]);
  return copy;
};

// ─── Event details ───────────────────────────────────────────────────────────

/** What the event row holds beyond the header's IEventResponse. */
type IEventDetails = Omit<
  IEventSettingsResponse,
  "eventId" | "name" | "theme" | "date" | "startTime" | "venue" | "gatesOpen"
>;

const eventDetails = new Map<string, IEventDetails>([
  [
    LIVE,
    {
      title: "SPCT 74th Grand Alumni Homecoming",
      slogan: "Managlahi man ang dalan, usa’g gigikanan",
      address: "McArthur Highway, Crossing Bayabas, Toril, Davao City, Philippines",
      contactEmail: "alumni@spctalumni.org",
      officeHours: "Mon–Fri, 8 AM – 5 PM",
      copyrightLine: "© 2022 St. Peter’s College Of Toril, Inc.",
    },
  ],
]);

export const eventDetailsOf = (eventId: string): IEventDetails =>
  eventDetails.get(eventId) ?? { slogan: "", address: "", contactEmail: "", officeHours: "", copyrightLine: "" };

/**
 * The event the public site shows: the current one, else the first listed —
 * as app_private.public_event() picks it.
 */
export const publicEvent = (): IEventResponse => events.find((e) => e.status === "live") ?? events[0];

/** The homepage's hero and the event share theme and slogan, as 08 keeps them in step. */
export const heroOf = (eventId: string) => {
  const homepage = homepageOf(eventId);
  return {
    theme: homepage.themeTitle || (events.find((e) => e.id === eventId)?.theme ?? ""),
    slogan: homepage.slogan || eventDetailsOf(eventId).slogan,
  };
};

const toEventSettings = (event: IEventResponse): IEventSettingsResponse => {
  const hero = heroOf(event.id);
  return {
    eventId: event.id,
    name: event.name,
    ...eventDetailsOf(event.id),
    theme: hero.theme,
    slogan: hero.slogan,
    date: event.startsAt.slice(0, 10),
    // A bare date means the time isn't announced yet.
    startTime: event.startsAt.includes("T") ? event.startsAt.slice(11, 16) : undefined,
    venue: event.venue,
    gatesOpen: event.gatesOpen,
  };
};

/** Uploaded logos, by the path handed back, so a saved path shows its picture. */
const uploads = new Map<string, string>();

const imageAt = (path?: string): IStoredImage | undefined =>
  path ? { path, url: uploads.get(path) ?? path } : undefined;

// ─── Registration ────────────────────────────────────────────────────────────

type IStoredWindow = Omit<IRegistrationSettingsResponse, "eventId" | "types" | "methods">;

const windows = new Map<string, IStoredWindow>([
  [
    LIVE,
    {
      opensOn: "2026-10-01",
      closesOn: "2027-04-30",
      paymentDeadline: "2027-04-30",
      capacity: 1500,
      status: "open",
      flagDuplicates: true,
      allowPayLater: true,
      requireProof: true,
    },
  ],
]);

export const registrationWindowOf = (eventId: string): IStoredWindow =>
  windows.get(eventId) ?? {
    status: "closed",
    flagDuplicates: true,
    allowPayLater: true,
    requireProof: true,
  };

/** `code` is the key the seeded types keep on the public site ("solo"…); new types use their id. */
type IStoredType = IRegistrationTypeSetting & { eventId: string; code?: IRegistrationTypeResponse["id"] };

const registrationTypes: IStoredType[] = [
  { code: "solo", name: "Alumni Only", description: "Just you", fee: 1500, maxGuests: 0, guestFee: 0, isAvailable: true },
  { code: "guest", name: "Alumni + Guest", description: "Up to 2 guests · ₱800 each", fee: 1500, maxGuests: 2, guestFee: 800, isAvailable: true },
  { code: "family", name: "Alumni + Family", description: "Up to 4 · ₱600 each", fee: 1500, maxGuests: 4, guestFee: 600, isAvailable: true },
  { code: "comp", name: "Complimentary", description: "Not available for this event", fee: 0, maxGuests: 0, guestFee: 0, isAvailable: false },
].map((type, i) => ({ ...type, eventId: LIVE, id: String(i + 1) }) as IStoredType);

type IStoredMethod = IPaymentMethodSetting & { eventId: string; copyValue: string; imageLabel: string };

const paymentMethods: IStoredMethod[] = (
  [
    [PaymentMethodEnum.GCash, "GCash", "SPCT Alumni Association", "0917 •••• 482", "Instant", "GCASH QR"],
    [PaymentMethodEnum.Maya, "Maya", "SPCT Alumni Association", "0918 •••• 207", "Instant", "MAYA QR"],
    [PaymentMethodEnum.Bank, "Bank deposit", "SPCT Alumni Assoc. · BDO", "•••• 5530", "1–2 days", "BANK DETAILS"],
    [PaymentMethodEnum.Cash, "Cash", "Alumni office, Mon–Fri", "8 AM – 5 PM", "Alumni office", "OFFICE MAP"],
  ] as const
).map(([method, name, accountName, accountNo, hint, imageLabel], i) => ({
  eventId: LIVE,
  id: String(i + 1),
  method,
  name,
  accountName,
  accountNo,
  hint,
  isActive: true,
  copyValue: method === PaymentMethodEnum.Cash ? `${accountName}, ${accountNo}` : accountNo,
  imageLabel,
}));

const typesOf = (eventId: string) => registrationTypes.filter((t) => t.eventId === eventId);
const methodsOf = (eventId: string) => paymentMethods.filter((m) => m.eventId === eventId);

const toType = (type: IStoredType): IRegistrationTypeSetting => omit(type, "eventId", "code");
const toMethod = (method: IStoredMethod): IPaymentMethodSetting => omit(method, "eventId", "copyValue", "imageLabel");

/** The form's second line when staff leave it empty. */
const describeType = (type: Pick<IRegistrationTypeSetting, "maxGuests" | "guestFee" | "isAvailable">) => {
  if (!type.isAvailable) return "Not available for this event";
  if (type.maxGuests === 0) return "Just you";
  return `Up to ${type.maxGuests} guests · ${formatPeso(type.guestFee)} each`;
};

/** The registration types as the public site offers them. */
export const publicTypesOf = (eventId: string): IRegistrationTypeResponse[] =>
  typesOf(eventId).map((t) => ({
    id: t.code ?? t.id,
    name: t.name,
    sub: t.description || describeType(t),
    fee: t.fee,
    maxGuests: t.maxGuests,
    guestFee: t.guestFee,
    available: t.isAvailable,
  }));

/** Where registrants send payment: the active methods. */
export const publicPayToOf = (eventId: string): IPayToResponse[] =>
  methodsOf(eventId)
    .filter((m) => m.isActive)
    .map((m) => ({
      method: m.method,
      name: m.name,
      hint: m.hint ?? "",
      accountName: m.accountName,
      accountNo: m.accountNo,
      copyValue: m.copyValue,
      imageLabel: m.imageLabel,
    }));

// ─── Roles and team ──────────────────────────────────────────────────────────

const MODULES = ["dashboard", "registrants", "payments", "checkin", "raffle", "content", "reports", "exports", "system"] as const;

/** The seed's matrix in column order: e = edit, v = view, - = none. */
const matrix = (cells: string): IPermissionMatrix =>
  Object.fromEntries(
    MODULES.map((module, i) => [module, cells[i] === "e" ? "edit" : cells[i] === "v" ? "view" : "none"]),
  ) as IPermissionMatrix;

type IStoredRole = Omit<IRoleResponse, "members">;

const roles: IStoredRole[] = (
  [
    ["Event Administrator", "Full access to every module", "eeeeeeeee"],
    ["Finance", "Verifies payments and runs exports", "vve---ve-"],
    ["Registration Staff", "Manages registrants and helps at check-in", "veve-----"],
    ["Check-In Staff", "Scans QR passes at the gates", "-v-e-----"],
    ["Raffle Operator", "Runs the raffle draw console", "---ve----"],
  ] as const
).map(([name, description, cells], i) => ({ id: String(i + 1), name, description, permissions: matrix(cells) }));

type IStoredStaff = Omit<IStaffUserResponse, "roleName" | "isYou"> & { hasSignedIn: boolean };

const staff: IStoredStaff[] = (
  [
    ["M. Reyes", "mreyes@example.org", "1", "active", 0],
    ["R. Tan", "rtan@example.org", "2", "active", 12 * MINUTE],
    ["J. Cruz", "jcruz@example.org", "4", "active", 120 * MINUTE],
    ["A. Lim", "alim@example.org", "3", "active", 26 * 60 * MINUTE],
    ["P. Dizon", "pdizon@example.org", "5", "invited", undefined],
  ] as const
).map(([fullName, email, roleId, status, lastActive], i) => ({
  id: String(i + 1),
  fullName,
  email,
  roleId,
  status,
  lastActiveAt: lastActive === undefined ? undefined : ago(lastActive),
  hasSignedIn: status !== "invited",
}));

/** The mock has no sign-in, so it acts as M. Reyes, the Event Administrator. */
const ME = "1";

const toStaff = (member: IStoredStaff): IStaffUserResponse => ({
  ...omit(member, "hasSignedIn"),
  roleName: roles.find((r) => r.id === member.roleId)?.name ?? "",
  isYou: member.id === ME,
});

const toRole = (role: IStoredRole): IRoleResponse => ({
  ...role,
  members: staff.filter((s) => s.roleId === role.id).length,
});

/**
 * Someone active must still be able to change System Settings, or nobody
 * could undo the change. `next` is the team and roles as they would be.
 */
const keepsAnAdministrator = (nextStaff: IStoredStaff[], nextRoles: IStoredRole[]) =>
  nextStaff.some(
    (s) => s.status === "active" && nextRoles.find((r) => r.id === s.roleId)?.permissions.system === "edit",
  );

const LOCKOUT = () =>
  mockError(409, "Someone active must keep edit access to System Settings. Give another member that first.");

// ─── Audit log ───────────────────────────────────────────────────────────────

type IStoredAudit = IAuditLogItemResponse & { eventId?: string; staffId?: string };

const audits: IStoredAudit[] = (
  [
    ["1", "dismissed_duplicate", "registrants", "Raymond Sunga", "Same email", "2026-10-12T21:05:00+08:00"],
    ["2", "rejected_payment", "registrants", "Raymond Sunga · ₱3,000", "Amount doesn’t match", "2026-10-14T10:02:00+08:00"],
    ["1", "published", "homepage_settings", "Homepage", "6 highlights", "2026-10-20T16:40:00+08:00"],
    ["2", "published", "announcements", "Verify your payment early", undefined, "2026-11-02T09:00:00+08:00"],
    ["1", "exported", "registrants", "Registrants · CSV", "1,250 rows", "2026-11-04T15:16:00+08:00"],
    ["1", "updated", "registration_types", "Alumni + Family", "₱1,500 · up to 4 guests at ₱600", "2026-11-10T11:20:00+08:00"],
    ["1", "invited", "staff_users", "P. Dizon", "Raffle Operator", "2026-11-18T14:05:00+08:00"],
  ] as const
).map(([staffId, action, recordType, recordLabel, details, at], i) => ({
  id: String(i + 1),
  eventId: LIVE,
  staffId,
  staffName: staff.find((s) => s.id === staffId)?.fullName,
  action,
  recordType,
  recordLabel,
  details,
  at,
}));

/** Every change is logged as the signed-in member; team and role changes belong to no event. */
const audit = (
  eventId: string | undefined,
  action: string,
  recordType: string,
  recordLabel: string,
  details?: string,
) => {
  audits.push({
    id: nextId(),
    eventId,
    staffId: ME,
    staffName: staff.find((s) => s.id === ME)?.fullName,
    action,
    recordType,
    recordLabel,
    details,
    at: now(),
  });
};

const matchesAudit = (row: IStoredAudit, request: IAuditLogRequest) => {
  const query = request.search?.trim().toLowerCase();
  const text = [row.action.replace(/_/g, " "), row.staffName, row.recordLabel, row.details].join(" ").toLowerCase();
  const at = Date.parse(row.at);
  return (
    (row.eventId === undefined || row.eventId === request.eventId) &&
    (!query || text.includes(query)) &&
    (!request.staffId || row.staffId === request.staffId) &&
    (!request.action || row.action === request.action) &&
    (!request.recordType || row.recordType === request.recordType) &&
    (!request.from || at >= Date.parse(request.from)) &&
    (!request.to || at <= Date.parse(request.to))
  );
};

// ─── Events ──────────────────────────────────────────────────────────────────

const registrationsOf = (eventId: string) => (eventId === events[0].id ? registrants.length : 0);

const toAdminEvent = (event: IEventResponse): IAdminEventResponse => ({
  id: event.id,
  name: event.name,
  theme: event.theme,
  startsAt: event.startsAt,
  venue: event.venue,
  status: event.status,
  registrations: registrationsOf(event.id),
});

// ─── The staff calls ─────────────────────────────────────────────────────────

export const mockSettingsApi = {
  uploadLogo: (file: File): Promise<string> => {
    const path = `branding/${Date.now()}-${file.name}`;
    uploads.set(path, URL.createObjectURL(file));
    return mockResponse(path);
  },

  event: {
    get: (eventId: string): Promise<IEventSettingsResponse> => {
      const event = events.find((e) => e.id === eventId);
      return event ? mockResponse(toEventSettings(event)) : notFound("event");
    },

    save: (request: IEventSettingsSaveRequest): Promise<IEventSettingsResponse> => {
      const event = events.find((e) => e.id === request.eventId);
      if (!event) return notFound("event");
      if (!request.name.trim()) return mockError(422, "Give the event a name.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(request.date)) return mockError(422, "Pick the event date.");

      event.name = request.name.trim();
      event.theme = request.theme.trim();
      event.venue = request.venue.trim();
      event.startsAt = request.startTime ? `${request.date}T${request.startTime}:00+08:00` : request.date;
      event.gatesOpen = request.gatesOpen;
      eventDetails.set(event.id, {
        title: request.title?.trim() || undefined,
        slogan: request.slogan.trim(),
        address: request.address.trim(),
        mapUrl: request.mapUrl?.trim() || undefined,
        contactEmail: request.contactEmail.trim(),
        officeHours: request.officeHours.trim(),
        officePhone: request.officePhone?.trim() || undefined,
        logo: imageAt(request.logoPath),
        copyrightLine: request.copyrightLine.trim(),
      });
      // Only the live event keeps a homepage; it shows the same hero text.
      Object.assign(homepageOf(event.id), { themeTitle: event.theme, slogan: request.slogan.trim() });
      audit(event.id, "updated", "events", "Event settings", event.name);
      return mockResponse(toEventSettings(event));
    },
  },

  registration: {
    get: (eventId: string): Promise<IRegistrationSettingsResponse> =>
      events.some((e) => e.id === eventId)
        ? mockResponse({
            eventId,
            ...registrationWindowOf(eventId),
            types: typesOf(eventId).map(toType),
            methods: methodsOf(eventId).map(toMethod),
          })
        : notFound("event"),

    save: ({ eventId, ...window }: IRegistrationSettingsSaveRequest): Promise<null> => {
      const event = events.find((e) => e.id === eventId);
      if (!event) return notFound("event");
      if (window.opensOn && window.closesOn && window.closesOn < window.opensOn)
        return mockError(422, "Registration can’t close before it opens.");
      if (window.capacity != null && window.capacity < 1) return mockError(422, "Capacity must be at least 1.");
      windows.set(eventId, window);
      if (window.capacity != null) event.capacity = window.capacity;
      audit(eventId, "updated", "registration_settings", "Registration window", `Status ${window.status}`);
      return mockResponse(null);
    },

    saveType: ({ eventId, id, ...fields }: IRegistrationTypeSaveRequest): Promise<IRegistrationTypeSetting> => {
      const existing = id ? registrationTypes.find((t) => t.id === id) : undefined;
      if (id && !existing) return notFound("registration type");
      if (!fields.name.trim()) return mockError(422, "Name the registration type.");
      if (fields.fee < 0 || fields.guestFee < 0 || fields.maxGuests < 0)
        return mockError(422, "Fees and guests can’t be negative.");
      if (typesOf(eventId).some((t) => t.id !== id && sameText(t.name, fields.name)))
        return mockError(409, "There’s already a registration type with that name.");

      const guestFee = fields.maxGuests > 0 ? fields.guestFee : 0;
      const saved: IStoredType = {
        ...existing,
        ...fields,
        name: fields.name.trim(),
        // Left empty, it's written for them, as the database function does.
        description: fields.description?.trim() || describeType({ ...fields, guestFee }),
        guestFee,
        eventId,
        id: existing?.id ?? nextId(),
      };
      if (existing) registrationTypes[registrationTypes.indexOf(existing)] = saved;
      else registrationTypes.push(saved);
      audit(eventId, existing ? "updated" : "created", "registration_types", saved.name, formatPeso(saved.fee));
      return mockResponse(toType(saved));
    },

    removeType: (id: string): Promise<null> => {
      const index = registrationTypes.findIndex((t) => t.id === id);
      if (index < 0) return notFound("registration type");
      const type = registrationTypes[index];
      if (type.eventId === events[0].id && registrants.some((r) => r.type === type.name))
        return mockError(409, "Registrants already chose this type. Turn it off instead.");
      registrationTypes.splice(index, 1);
      audit(type.eventId, "deleted", "registration_types", type.name);
      return mockResponse(null);
    },

    saveMethod: ({ eventId, id, ...fields }: IPaymentMethodSaveRequest): Promise<IPaymentMethodSetting> => {
      const existing = id ? paymentMethods.find((m) => m.id === id) : undefined;
      if (id && !existing) return notFound("payment method");
      if (!fields.name.trim()) return mockError(422, "Name the payment method.");
      if (methodsOf(eventId).some((m) => m.id !== id && m.method === fields.method))
        return mockError(409, `There’s already a ${fields.method} payment method.`);

      const accountNo = fields.accountNo.trim();
      const saved: IStoredMethod = {
        ...fields,
        name: fields.name.trim(),
        accountName: fields.accountName.trim(),
        accountNo,
        hint: fields.hint?.trim() || undefined,
        eventId,
        id: existing?.id ?? nextId(),
        // A changed number is what Copy should give; otherwise keep the seeded wording.
        copyValue: existing && existing.accountNo === accountNo ? existing.copyValue : accountNo,
        imageLabel: existing?.imageLabel ?? fields.name.trim().toUpperCase(),
      };
      if (existing) paymentMethods[paymentMethods.indexOf(existing)] = saved;
      else paymentMethods.push(saved);
      audit(eventId, existing ? "updated" : "created", "payment_methods", saved.name, saved.isActive ? "On" : "Off");
      return mockResponse(toMethod(saved));
    },

    removeMethod: (id: string): Promise<null> => {
      const index = paymentMethods.findIndex((m) => m.id === id);
      if (index < 0) return notFound("payment method");
      const method = paymentMethods[index];
      if (method.eventId === events[0].id && registrants.some((r) => r.method === method.method))
        return mockError(409, "Payments were made with this method. Turn it off instead.");
      paymentMethods.splice(index, 1);
      audit(method.eventId, "deleted", "payment_methods", method.name);
      return mockResponse(null);
    },
  },

  team: {
    getAll: (): Promise<IStaffUserResponse[]> => mockResponse(staff.map(toStaff)),

    save: ({ id, fullName, email, roleId }: IStaffSaveRequest): Promise<IStaffUserResponse> => {
      const existing = id ? staff.find((s) => s.id === id) : undefined;
      if (id && !existing) return notFound("team member");
      const role = roles.find((r) => r.id === roleId);
      if (!role) return notFound("role");
      if (!fullName.trim()) return mockError(422, "Add their name.");

      if (!existing) {
        const address = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return mockError(422, "Enter a valid email address.");
        if (staff.some((s) => s.email === address)) return mockError(409, "That email is already on the team.");
        const invited: IStoredStaff = {
          id: nextId(),
          fullName: fullName.trim(),
          email: address,
          roleId,
          status: "invited",
          hasSignedIn: false,
        };
        staff.push(invited);
        audit(undefined, "invited", "staff_users", invited.fullName, role.name);
        return mockResponse(toStaff(invited));
      }

      if (existing.id === ME && existing.roleId !== roleId)
        return mockError(409, "You can’t change your own role. Ask another administrator.");
      const next = { ...existing, fullName: fullName.trim(), roleId };
      if (!keepsAnAdministrator(staff.map((s) => (s.id === next.id ? next : s)), roles)) return LOCKOUT();
      staff[staff.indexOf(existing)] = next;
      audit(undefined, "updated", "staff_users", next.fullName, role.name);
      return mockResponse(toStaff(next));
    },

    setStatus: ({ id, enabled }: IStaffStatusRequest): Promise<IStaffUserResponse> => {
      const member = staff.find((s) => s.id === id);
      if (!member) return notFound("team member");
      if (member.id === ME) return mockError(409, "You can’t turn off your own access.");
      const next: IStoredStaff = {
        ...member,
        status: enabled ? (member.hasSignedIn ? "active" : "invited") : "disabled",
      };
      if (!keepsAnAdministrator(staff.map((s) => (s.id === id ? next : s)), roles)) return LOCKOUT();
      staff[staff.indexOf(member)] = next;
      audit(undefined, enabled ? "enabled" : "disabled", "staff_users", member.fullName);
      return mockResponse(toStaff(next));
    },

    remove: (id: string): Promise<null> => {
      const member = staff.find((s) => s.id === id);
      if (!member) return notFound("team member");
      if (member.id === ME) return mockError(409, "You can’t remove yourself from the team.");
      if (!keepsAnAdministrator(staff.filter((s) => s.id !== id), roles)) return LOCKOUT();
      staff.splice(staff.indexOf(member), 1);
      audit(undefined, "removed", "staff_users", member.fullName);
      return mockResponse(null);
    },
  },

  roles: {
    getAll: (): Promise<IRoleResponse[]> => mockResponse(roles.map(toRole)),

    save: ({ id, name, description, permissions }: IRoleSaveRequest): Promise<IRoleResponse> => {
      const existing = id ? roles.find((r) => r.id === id) : undefined;
      if (id && !existing) return notFound("role");
      if (!name.trim()) return mockError(422, "Name the role.");
      if (roles.some((r) => r.id !== id && sameText(r.name, name)))
        return mockError(409, "There’s already a role with that name.");

      const saved: IStoredRole = {
        id: existing?.id ?? nextId(),
        name: name.trim(),
        description: description?.trim() || undefined,
        permissions: { ...matrix(""), ...permissions },
      };
      const nextRoles = existing ? roles.map((r) => (r.id === saved.id ? saved : r)) : [...roles, saved];
      if (!keepsAnAdministrator(staff, nextRoles)) return LOCKOUT();
      if (existing) roles[roles.indexOf(existing)] = saved;
      else roles.push(saved);
      audit(undefined, existing ? "updated" : "created", "roles", saved.name);
      return mockResponse(toRole(saved));
    },

    remove: (id: string): Promise<null> => {
      const role = roles.find((r) => r.id === id);
      if (!role) return notFound("role");
      if (staff.some((s) => s.roleId === id))
        return mockError(409, "Members still have this role. Give them another role first.");
      if (role.permissions.system === "edit" && !roles.some((r) => r.id !== id && r.permissions.system === "edit"))
        return mockError(409, "This is the last role that can change System Settings.");
      roles.splice(roles.indexOf(role), 1);
      audit(undefined, "deleted", "roles", role.name);
      return mockResponse(null);
    },
  },

  audit: {
    getAll: (request: IAuditLogRequest): Promise<IAuditLogResponse> => {
      const inEvent = audits.filter((row) => row.eventId === undefined || row.eventId === request.eventId);
      const rows = inEvent.filter((row) => matchesAudit(row, request)).sort((a, b) => b.at.localeCompare(a.at));
      const start = (request.page - 1) * request.pageSize;
      const unique = (values: (string | undefined)[]) => [...new Set(values.filter((v): v is string => !!v))].sort();
      const staffIds = unique(inEvent.map((row) => row.staffId));
      return mockResponse({
        items: rows.slice(start, start + request.pageSize).map((row) => omit(row, "eventId", "staffId")),
        total: rows.length,
        page: request.page,
        pageSize: request.pageSize,
        staff: staffIds.map((id) => ({ id, name: inEvent.find((row) => row.staffId === id)?.staffName ?? "" })),
        actions: unique(inEvent.map((row) => row.action)),
        recordTypes: unique(inEvent.map((row) => row.recordType)),
      });
    },
  },

  events: {
    getAll: (): Promise<IAdminEventResponse[]> =>
      mockResponse(
        [...events]
          .sort((a, b) => Number(b.status === "live") - Number(a.status === "live") || b.startsAt.localeCompare(a.startsAt))
          .map(toAdminEvent),
      ),

    create: ({ name, theme, date, venue }: IEventCreateRequest): Promise<IAdminEventResponse> => {
      if (!name.trim()) return mockError(422, "Give the event a name.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return mockError(422, "Pick the event date.");
      const event: IEventResponse = {
        id: nextId(),
        name: name.trim(),
        theme: theme?.trim() ?? "",
        startsAt: date,
        venue: venue?.trim() ?? "",
        status: "upcoming",
        gatesOpen: false,
        capacity: 0,
      };
      // A new homecoming starts from the current one's fees, payment details and contact lines.
      const from = publicEvent();
      const fromDetails = eventDetailsOf(from.id);
      eventDetails.set(event.id, {
        slogan: "",
        address: fromDetails.address,
        contactEmail: fromDetails.contactEmail,
        officeHours: fromDetails.officeHours,
        officePhone: fromDetails.officePhone,
        logo: fromDetails.logo,
        copyrightLine: fromDetails.copyrightLine,
      });
      const fromWindow = registrationWindowOf(from.id);
      windows.set(event.id, { ...fromWindow, opensOn: undefined, closesOn: undefined, paymentDeadline: undefined, status: "closed" });
      event.capacity = fromWindow.capacity ?? 0;
      typesOf(from.id).forEach((t) => registrationTypes.push({ ...t, eventId: event.id, id: nextId() }));
      methodsOf(from.id).forEach((m) => paymentMethods.push({ ...m, eventId: event.id, id: nextId() }));
      events.push(event);
      audit(event.id, "created", "events", event.name);
      return mockResponse(toAdminEvent(event));
    },

    setCurrent: (id: string): Promise<null> => {
      const event = events.find((e) => e.id === id);
      if (!event) return notFound("event");
      // One current event: the one it replaces is done.
      events.forEach((e) => {
        if (e.status === "live" && e.id !== id) Object.assign(e, { status: "closed", gatesOpen: false });
      });
      event.status = "live";
      audit(event.id, "set_current", "events", event.name);
      return mockResponse(null);
    },

    archive: (id: string): Promise<null> => {
      const event = events.find((e) => e.id === id);
      if (!event) return notFound("event");
      event.status = "closed";
      event.gatesOpen = false;
      windows.set(id, { ...registrationWindowOf(id), status: "closed" });
      audit(event.id, "archived", "events", event.name);
      return mockResponse(null);
    },
  },
};
