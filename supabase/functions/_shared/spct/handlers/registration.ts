import { audit } from "../audit.ts";
import type { Ctx } from "../context.ts";
import type { Scope } from "../db.ts";
import { ApiError, conflict } from "../errors.ts";
import type { EventRow } from "../event.ts";
import { classmateLimit, loadEvent, requireOpen } from "../event.ts";
import { once } from "../idempotency.ts";
import { addAttendee, createGroup, type NewPerson } from "../people.ts";
import { requirePermission, requireStaff } from "../staff.ts";
import { batchYear, boolean, email, Fields, object, personName, phone, text, type PersonName } from "../validate.ts";
import { startChallenge } from "./access.ts";
import { result, type Handler } from "./types.ts";

export interface RegistrationInput {
  contact: NewPerson & { email?: string; phone?: string };
  attending: boolean;
  classmates: PersonName[];
  consentVersion: string;
  updates: boolean;
}

/** The contract's Registration. Online, the contact's email and phone are required; staff may leave them out. */
export function parseRegistration(body: unknown, event: EventRow, contactRequired: boolean): RegistrationInput {
  const f = new Fields();
  const o = object(body, "", ["contact", "attending", "classmates", "consentVersion", "authorized", "updates"], f);
  const c = object(o.contact, "contact", ["name", "batch", "email", "phone"], f);
  const name = personName(c.name, "contact.name", f);
  const batch = batchYear(c.batch, "contact.batch", f, event.min_batch, event.max_batch) ?? 0;
  const contact = {
    ...name,
    batch,
    email: email(c.email, "contact.email", f, contactRequired),
    phone: phone(c.phone, "contact.phone", f, contactRequired),
  };
  const attending = boolean(o.attending, "attending", f) ?? false;

  let classmates: PersonName[] = [];
  if (o.classmates !== undefined) {
    if (!Array.isArray(o.classmates) || o.classmates.length < 1 || o.classmates.length > 100) {
      f.add("classmates", "Send between 1 and 100 classmates, or leave them out.");
    } else {
      classmates = o.classmates.map((m, i) => personName(m, `classmates.${i}`, f));
    }
  }
  const limit = classmateLimit(event);
  if (classmates.length > limit) f.add("classmates", `You can register up to ${limit} classmates.`);
  if (!attending && classmates.length === 0) f.add("attending", "Add at least one person who is coming.");

  const consentVersion = text(o.consentVersion, "consentVersion", f, { required: true, max: 40, label: "the notice version" }) ?? "";
  if (o.authorized !== true) f.add("authorized", "Confirm you may register these classmates.");
  const updates = boolean(o.updates, "updates", f) ?? false;
  f.throwIfAny();

  if (event.settings.consent_version && consentVersion !== event.settings.consent_version) {
    throw conflict("consent_outdated", "The privacy notice changed. Reload the page and review it again.");
  }
  return { contact, attending, classmates, consentVersion, updates };
}

/** One group and its people, atomically. Classmates take the contact's batch. */
export async function registerPeople(
  scope: Scope,
  ctx: Ctx,
  input: RegistrationInput,
  source: "online" | "admin" | "walk_in",
  staffId: string | null,
) {
  const group = await createGroup(scope, ctx, {
    contact: input.contact,
    source,
    consentVersion: input.consentVersion,
    updates: input.updates,
    staffId,
  });
  const people = [
    ...(input.attending ? [{ person: input.contact, organizer: true }] : []),
    ...input.classmates.map((m) => ({ person: { ...m, batch: input.contact.batch }, organizer: false })),
  ];
  const added = [];
  for (const p of people) added.push({ ...(await addAttendee(scope, ctx, group.id, p.person, p.organizer)), organizer: p.organizer });
  await audit(scope, ctx, {
    staffId,
    groupId: group.id,
    action: "registration.created",
    targetType: "registration_group",
    targetId: group.id,
    details: { source, attendees: added.length, review: added.filter((a) => a.status === "review").length },
  });
  return { group, added };
}

const summary = (added: Array<{ status: string }>) => ({
  attendees: added.length,
  passes: added.filter((a) => a.status === "active").length,
  review: added.filter((a) => a.status === "review").length,
  admissionCentavos: 0,
});

/** Public registration. Only the acknowledgement comes back; passes need the emailed code. */
export const registerGroup: Handler = async (scope, ctx, req) => {
  const event = await loadEvent(scope);
  requireOpen(event, "online", ctx.now());
  const input = parseRegistration(req.body, event, true);
  const after: Array<() => Promise<unknown>> = [];
  const stored = await once(scope, ctx, { method: "POST", path: req.path, actor: `guest:${ctx.guestId}` }, req.body, async () => {
    const { group, added } = await registerPeople(scope, ctx, input, "online", null);
    const challenge = await startChallenge(scope, ctx, event, group.id, input.contact.email!);
    after.push(challenge.send);
    return {
      status: 200,
      body: result({ reference: group.reference, ...summary(added), challengeId: challenge.id }, { id: group.id, status: "registered" }),
    };
  });
  return { ...stored, after };
};

/** A registration taken by staff (phone, paper form). Contact details are optional. */
export const staffRegistration: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "edit");
  const event = await loadEvent(scope);
  if (event.state !== "live" && event.state !== "draft") throw new ApiError(409, "event_closed", "This event no longer takes registrations.");
  const input = parseRegistration(req.body, event, false);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const { group, added } = await registerPeople(scope, ctx, input, "admin", staff.staffId);
    return {
      status: 200,
      body: result(
        { reference: group.reference, ...summary(added), attendeeIds: added.map((a) => a.id) },
        { id: group.id, status: "registered" },
      ),
    };
  });
};
