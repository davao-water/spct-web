/**
 * The staff Registrants and Payments screens against the in-memory mock: the
 * same registrants as the dashboard (mock.db.ts) and the public site
 * (mock.public.ts), so a registrant edited here shows changed everywhere.
 * Answers in the shapes supabase.registrants.ts gets from 09_admin_registrants.sql.
 *
 * Seeded registrants carry only a name, batch, type and combined status; the
 * profile, guests and payment history are derived from those the first time
 * staff look, then stored on the row.
 */
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import type {
  IPaymentRecordRequest,
  IPaymentRefundRequest,
  IPaymentRowsRequest,
  IPaymentWaiveRequest,
} from "../../models/data/payment/payment.request";
import type {
  IPaymentRecordResponse,
  IPaymentRecordStatus,
  IPaymentRowsResponse,
} from "../../models/data/payment/payment.response";
import type {
  IBatchStatsRequest,
  IGuestRowsRequest,
  IGuestSaveRequest,
  IRegistrantNoteRequest,
  IRegistrantRowsRequest,
  IRegistrantSaveRequest,
  IRegistrantStatusRequest,
} from "../../models/data/registrant/registrant.request";
import type {
  IBatchStatsResponse,
  IDepartment,
  IGuestResponse,
  IGuestRowResponse,
  IGuestRowsResponse,
  IPaymentStatus,
  IRegistrantActivityResponse,
  IRegistrantDetailResponse,
  IRegistrantRowResponse,
  IRegistrantRowsResponse,
  IRegistrantTypeOptionResponse,
  IRegistrationStatus,
} from "../../models/data/registrant/registrant.response";
import { formatPeso } from "../../utils/format.utils";
import {
  allRegistrantsOf,
  events,
  logActivity,
  MOCK_STAFF,
  nextRecordId,
  nextRegistrantId,
  paymentsOf,
  priceOf,
  registrants,
  type IMockGuest,
  type IMockPayment,
  type IMockProfile,
  type IMockRegistrant,
} from "./mock.db";
import { contactOf, guestsOf } from "./mock.public";
import { publicTypesOf } from "./mock.settings";
import { mockError, mockResponse } from "./mock.utils";

/** Every mock registrant belongs to the live event. */
const EVENT_ID = events[0].id;
const EVENT_YEAR = 2027;
/** Batches the school counts as active: the mock's seeded years. */
const ACTIVE_BATCHES = 50;

const now = () => new Date().toISOString();
const today = () => now().slice(0, 10);
const gone = () => mockError(404, "That registrant no longer exists.");
const isCheckedIn = (r: IMockRegistrant) => r.status === RegistrantStatusEnum.CheckedIn;
const digitsOf = (value?: string) => (value ?? "").replace(/\D/g, "");
const clean = (value?: string) => value?.trim() || undefined;

/** A check-in owns `updatedAt` (its time), so later edits leave it alone. */
const touch = (r: IMockRegistrant) => {
  if (!isCheckedIn(r)) r.updatedAt = now();
};

const findRegistrant = (id: string) => registrants.find((r) => String(r.id) === id);

// ─── Derived fields ──────────────────────────────────────────────────────────

const typesOf = (eventId: string): IRegistrantTypeOptionResponse[] =>
  publicTypesOf(eventId).map(({ id, name, fee, maxGuests, guestFee, available }) => ({
    id,
    name,
    fee,
    maxGuests,
    guestFee,
    available,
  }));

const typeOf = (r: IMockRegistrant) => typesOf(EVENT_ID).find((t) => t.name === r.type);

export const paymentStatusOf = (r: IMockRegistrant): IPaymentStatus => {
  if (r.paymentStatus) return r.paymentStatus;
  if (r.proof) return "pending_verification";
  if (r.status === RegistrantStatusEnum.Verified || isCheckedIn(r)) return "verified";
  if (r.status === RegistrantStatusEnum.Rejected) return "rejected";
  return r.method === PaymentMethodEnum.Cash ? "cash_pending" : "unpaid";
};

export const registrationStatusOf = (r: IMockRegistrant): IRegistrationStatus => {
  if (r.registrationStatus) return r.registrationStatus;
  const paid = paymentStatusOf(r);
  return paid === "verified" || paid === "waived" || isCheckedIn(r) ? "confirmed" : "pending";
};

const DEPARTMENT_SPREAD: IDepartment[] = [
  "college", "college", "college", "college", "college",
  "high_school", "high_school", "high_school", "elementary", "senior_high",
];

const profileOf = (r: IMockRegistrant): IMockProfile => {
  if (r.profile) return r.profile;
  const [firstName = "", ...rest] = r.fullName.split(" ");
  return {
    firstName,
    lastName: rest.join(" "),
    department: DEPARTMENT_SPREAD[(r.id * 37) % DEPARTMENT_SPREAD.length],
    showOnBatch: r.id % 3 === 0,
  };
};

const guestListOf = (r: IMockRegistrant): IMockGuest[] => {
  r.guestList ??= guestsOf(r).map((fullName, i) => ({
    id: nextRecordId(),
    fullName,
    relationship: i === 0 ? "spouse_partner" : "child",
    meal: (r.id + i) % 13 === 0 ? "vegetarian" : (r.id + i) % 11 === 0 ? "no_pork" : "regular",
    raffleEligible: true,
  }));
  return r.guestList;
};

/** Counting guests doesn't need their details stored. */
const guestCountOf = (r: IMockRegistrant) => (r.guestList ?? guestsOf(r)).length;

/** The type's fee plus each guest, as 09's reg_reprice does; the public record follows. */
const reprice = (r: IMockRegistrant) => {
  const type = typeOf(r);
  if (type) r.amountDue = type.fee + guestListOf(r).length * type.guestFee;
};

const setGuests = (r: IMockRegistrant, guests: IMockGuest[]) => {
  r.guestList = guests;
  r.guests = guests.map((g) => g.fullName);
  reprice(r);
  touch(r);
};

// ─── Response shapes ─────────────────────────────────────────────────────────

const toRow = (r: IMockRegistrant): IRegistrantRowResponse => ({
  id: String(r.id),
  referenceNo: r.referenceNo,
  fullName: r.fullName,
  batch: r.batch,
  typeName: r.type,
  guests: guestCountOf(r),
  registrationStatus: registrationStatusOf(r),
  paymentStatus: paymentStatusOf(r),
  checkedInAt: isCheckedIn(r) ? r.updatedAt : undefined,
  createdAt: r.createdAt,
  proofId: r.proof && String(r.proof.id),
});

const toGuest = (r: IMockRegistrant, g: IMockGuest): IGuestResponse => ({
  id: String(g.id),
  registrantId: String(r.id),
  fullName: g.fullName,
  relationship: g.relationship,
  meal: g.meal,
  mobile: g.mobile,
  raffleEligible: g.raffleEligible,
  checkedInAt: isCheckedIn(r) ? r.updatedAt : undefined,
});

const receiptName = (method: PaymentMethodEnum) => `${method.toLowerCase()}-receipt.jpg`;

const toPayment = (r: IMockRegistrant, p: IMockPayment): IPaymentRecordResponse => ({
  id: String(p.id),
  registrantId: String(r.id),
  referenceNo: r.referenceNo,
  fullName: r.fullName,
  batch: r.batch,
  method: p.method,
  amountExpected: p.amountExpected,
  amountPaid: p.amountPaid,
  reference: p.reference,
  paidOn: p.paidOn?.slice(0, 10),
  status: p.status,
  submittedAt: p.submittedAt,
  hasProof: p.hasProof,
  fileName: p.hasProof ? receiptName(p.method) : undefined,
  loggedBy: p.loggedBy,
  reviewedBy: p.reviewedBy,
  reviewedAt: p.reviewedAt,
  rejectionReason: p.rejectionReason,
});

/** Closed records and the report waiting for review, newest first. */
const paymentRecordsOf = (r: IMockRegistrant): IPaymentRecordResponse[] => {
  const records = paymentsOf(r).map((p) => toPayment(r, p));
  if (r.proof) {
    records.push({
      id: String(r.proof.id),
      registrantId: String(r.id),
      referenceNo: r.referenceNo,
      fullName: r.fullName,
      batch: r.batch,
      method: r.method,
      amountExpected: priceOf(r),
      amountPaid: r.proof.amountPaid,
      reference: r.proof.reference,
      paidOn: r.proof.paidOn.slice(0, 10),
      status: "pending_verification",
      submittedAt: r.proof.uploadedAt,
      hasProof: true,
      fileName: receiptName(r.method),
    });
  }
  return records.sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
};

const activityOf = (r: IMockRegistrant): IRegistrantActivityResponse[] => {
  const submitted = paymentsOf(r)
    .filter((p) => !p.loggedBy)
    .map((p) => ({ at: p.submittedAt, id: p.id, amount: p.amountPaid }));
  if (r.proof) submitted.push({ at: r.proof.uploadedAt, id: r.proof.id, amount: r.proof.amountPaid });

  return [
    ...(r.activity ?? []).map((a) => ({ ...a, id: String(a.id) })),
    ...submitted.map((s) => ({
      id: `submitted-${s.id}`,
      action: "payment_submitted",
      by: "registrant",
      at: s.at,
      details: formatPeso(s.amount),
    })),
    { id: `registered-${r.id}`, action: "registered", at: r.createdAt },
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
};

const toDetail = (r: IMockRegistrant): IRegistrantDetailResponse => {
  const profile = profileOf(r);
  const contact = contactOf(r);
  const payments = paymentRecordsOf(r);
  const type = typeOf(r);
  return {
    id: String(r.id),
    eventId: EVENT_ID,
    referenceNo: r.referenceNo,
    fullName: r.fullName,
    firstName: profile.firstName,
    middleName: profile.middleName,
    lastName: profile.lastName,
    suffix: profile.suffix,
    nickname: profile.nickname,
    email: contact.email,
    mobile: contact.phone,
    city: contact.city,
    country: profile.country,
    batch: r.batch,
    department: profile.department,
    program: profile.program,
    studentNo: profile.studentNo,
    showOnBatch: profile.showOnBatch,
    typeId: type?.id ?? "",
    typeName: r.type,
    shirtSize: profile.shirtSize,
    meal: profile.meal,
    accessibility: profile.accessibility,
    instructions: profile.instructions,
    totalAmount: priceOf(r),
    amountPaid: payments.filter((p) => p.status === "verified").reduce((sum, p) => sum + p.amountPaid, 0),
    registrationStatus: registrationStatusOf(r),
    paymentStatus: paymentStatusOf(r),
    raffleEligible: true,
    checkIn: isCheckedIn(r) ? { at: r.updatedAt, gate: r.gate ?? "Desk" } : undefined,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    guests: guestListOf(r).map((g) => toGuest(r, g)),
    payments,
    proofId: r.proof && String(r.proof.id),
    activity: activityOf(r),
  };
};

// ─── Duplicates ──────────────────────────────────────────────────────────────

/**
 * Groups of live registrations that may be one person. Seeded rows derive
 * their email and mobile from the name, so only addresses someone actually
 * typed (registering, or staff editing) are compared; names are compared
 * within a batch.
 */
const duplicateGroups = (live: IMockRegistrant[]) => {
  const group = (keyOf: (r: IMockRegistrant) => string | undefined) => {
    const groups = new Map<string, IMockRegistrant[]>();
    live.forEach((r) => {
      const key = keyOf(r);
      if (key) groups.set(key, [...(groups.get(key) ?? []), r]);
    });
    return [...groups.values()].filter((rows) => rows.length > 1);
  };
  return {
    email: group((r) => r.email?.trim().toLowerCase()),
    mobile: group((r) => digitsOf(r.phone) || undefined),
    nameBatch: group((r) => {
      const p = profileOf(r);
      return `${p.firstName} ${p.lastName}`.toLowerCase() + `|${r.batch}`;
    }),
  };
};

// ─── Validation ──────────────────────────────────────────────────────────────

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const checkRegistrant = (request: IRegistrantSaveRequest, guestCount: number) => {
  if (!request.firstName.trim() || !request.lastName.trim()) return "Enter the first and last name.";
  if (!EMAIL.test(request.email.trim())) return "Enter a valid email address.";
  if (!request.batch || request.batch < 1900 || request.batch > EVENT_YEAR) return "Pick the batch year.";
  const type = typesOf(request.eventId).find((t) => t.id === request.typeId);
  if (!type) return "Pick a registration type.";
  if (guestCount > type.maxGuests)
    return `${type.name} allows up to ${type.maxGuests} guests. Remove guests first or pick another type.`;
  return undefined;
};

const profileFrom = (request: IRegistrantSaveRequest): IMockProfile => ({
  firstName: request.firstName.trim(),
  middleName: clean(request.middleName),
  lastName: request.lastName.trim(),
  suffix: clean(request.suffix),
  nickname: clean(request.nickname),
  country: clean(request.country),
  department: request.department,
  program: clean(request.program),
  studentNo: clean(request.studentNo),
  showOnBatch: request.showOnBatch,
  shirtSize: clean(request.shirtSize),
  meal: request.meal,
  accessibility: clean(request.accessibility),
  instructions: clean(request.instructions),
});

const fullNameOf = (p: IMockProfile) =>
  [p.firstName, p.middleName, p.lastName, p.suffix].filter(Boolean).join(" ").replace(/\s+/g, " ");

const findGuest = (id: string) => {
  for (const r of registrants) {
    const guest = r.guestList?.find((g) => String(g.id) === id);
    if (guest) return { registrant: r, guest };
  }
  return undefined;
};

const findPayment = (id: string) => {
  for (const r of registrants) {
    const payment = r.payments?.find((p) => String(p.id) === id);
    if (payment) return { registrant: r, payment };
  }
  return undefined;
};

const page = <T>(rows: T[], request: { page: number; pageSize: number }) => {
  const start = (request.page - 1) * request.pageSize;
  return { items: rows.slice(start, start + request.pageSize), total: rows.length, page: request.page, pageSize: request.pageSize };
};

// ─── Endpoints ───────────────────────────────────────────────────────────────

export const mockRegistrantsApi = {
  registrants: {
    getRows: (request: IRegistrantRowsRequest) => {
      const all = allRegistrantsOf(request.eventId);
      const live = all.filter((r) => registrationStatusOf(r) !== "cancelled");
      const duplicates = duplicateGroups(live);
      const flagged = new Set(Object.values(duplicates).flat(2));

      const query = request.search?.trim().toLowerCase();
      const queryDigits = digitsOf(query);
      const typeName = request.typeId && typesOf(request.eventId).find((t) => t.id === request.typeId)?.name;
      const rows = all
        .filter((r) => {
          if (query) {
            const contact = contactOf(r);
            const hit =
              r.fullName.toLowerCase().includes(query) ||
              r.referenceNo.toLowerCase().includes(query) ||
              contact.email.includes(query) ||
              (queryDigits.length >= 4 && digitsOf(contact.phone).includes(queryDigits));
            if (!hit) return false;
          }
          return (
            (!request.registration || registrationStatusOf(r) === request.registration) &&
            (!request.payment || paymentStatusOf(r) === request.payment) &&
            (!request.batch || r.batch === request.batch) &&
            (!typeName || r.type === typeName) &&
            (!request.duplicatesOnly || flagged.has(r))
          );
        })
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.referenceNo.localeCompare(a.referenceNo));

      const paged = page(rows, request);
      const response: IRegistrantRowsResponse = {
        ...paged,
        items: paged.items.map(toRow),
        counts: {
          all: live.length,
          pending: live.filter((r) => registrationStatusOf(r) === "pending").length,
          confirmed: live.filter((r) => registrationStatusOf(r) === "confirmed").length,
          cancelled: all.length - live.length,
        },
        duplicates: {
          email: duplicates.email.length,
          mobile: duplicates.mobile.length,
          nameBatch: duplicates.nameBatch.length,
        },
      };
      return mockResponse(response);
    },

    get: (id: string) => {
      const r = findRegistrant(id);
      return r ? mockResponse(toDetail(r)) : gone();
    },

    getTypes: (eventId: string) => mockResponse(typesOf(eventId)),

    save: (request: IRegistrantSaveRequest) => {
      const existing = request.id ? findRegistrant(request.id) : undefined;
      if (request.id && !existing) return gone();
      const guestCount = existing ? guestListOf(existing).length : (request.guests ?? []).length;
      const problem = checkRegistrant(request, guestCount);
      if (problem) return mockError(400, problem);
      if (!existing && (request.guests ?? []).some((g) => !g.fullName.trim()))
        return mockError(400, "Enter each guest's name.");

      const type = typesOf(request.eventId).find((t) => t.id === request.typeId)!;
      const profile = profileFrom(request);
      const at = now();

      if (existing) {
        existing.profile = profile;
        existing.fullName = fullNameOf(profile);
        existing.batch = request.batch;
        existing.type = type.name;
        existing.email = request.email.trim().toLowerCase();
        existing.phone = clean(request.mobile);
        existing.city = clean(request.city);
        reprice(existing);
        touch(existing);
        logActivity(existing, "updated");
        return mockResponse(toDetail(existing));
      }

      const id = nextRegistrantId();
      const r: IMockRegistrant = {
        id,
        referenceNo: `SPCT-27-${String(5000 + id).padStart(6, "0")}`,
        fullName: fullNameOf(profile),
        batch: request.batch,
        type: type.name,
        method: PaymentMethodEnum.Cash,
        status: RegistrantStatusEnum.PendingVerification,
        createdAt: at,
        updatedAt: at,
        email: request.email.trim().toLowerCase(),
        phone: clean(request.mobile),
        city: clean(request.city),
        profile,
        payments: [],
        activity: [],
      };
      setGuests(
        r,
        (request.guests ?? []).map((g) => ({
          id: nextRecordId(),
          fullName: g.fullName.trim(),
          relationship: g.relationship,
          meal: g.meal,
          mobile: clean(g.mobile),
          raffleEligible: true,
        })),
      );
      registrants.push(r);
      logActivity(r, "created", "Added by staff");
      if (request.note?.trim()) logActivity(r, "note", request.note.trim());
      return mockResponse(toDetail(r));
    },

    setStatus: (request: IRegistrantStatusRequest) => {
      const r = findRegistrant(request.id);
      if (!r) return gone();
      if (registrationStatusOf(r) === request.status) return mockResponse(toDetail(r));
      if (request.status === "cancelled" && isCheckedIn(r))
        return mockError(409, "Already checked in, so this registration can't be cancelled.");
      // Back to pending lets the payment decide again, as a fresh registration would.
      r.registrationStatus = request.status === "pending" ? undefined : request.status;
      touch(r);
      const action = request.status === "pending" ? "reinstated" : request.status;
      logActivity(r, action, request.reason?.trim() || undefined);
      return mockResponse(toDetail(r));
    },

    remove: (id: string) => {
      const index = registrants.findIndex((r) => String(r.id) === id);
      if (index < 0) return gone();
      registrants.splice(index, 1);
      return mockResponse(null);
    },

    addNote: ({ registrantId, note }: IRegistrantNoteRequest) => {
      const r = findRegistrant(registrantId);
      if (!r) return gone();
      if (!note.trim()) return mockError(400, "Write the note first.");
      logActivity(r, "note", note.trim());
      return mockResponse(toDetail(r));
    },

    getBatchStats: ({ eventId, department }: IBatchStatsRequest) => {
      const live = allRegistrantsOf(eventId).filter(
        (r) => registrationStatusOf(r) !== "cancelled" && (!department || profileOf(r).department === department),
      );
      const byBatch = new Map<number, { registered: number; confirmed: number; guests: number }>();
      live.forEach((r) => {
        const row = byBatch.get(r.batch) ?? { registered: 0, confirmed: 0, guests: 0 };
        row.registered += 1;
        if (registrationStatusOf(r) === "confirmed") row.confirmed += 1;
        row.guests += guestCountOf(r);
        byBatch.set(r.batch, row);
      });
      const response: IBatchStatsResponse = {
        items: [...byBatch.entries()]
          .map(([batch, row]) => ({ batch, ...row }))
          .sort((a, b) => b.registered - a.registered || b.batch - a.batch),
        activeBatches: eventId === EVENT_ID ? ACTIVE_BATCHES : 0,
        namesShown: live.filter((r) => profileOf(r).showOnBatch).length,
      };
      return mockResponse(response);
    },
  },

  guests: {
    getRows: (request: IGuestRowsRequest) => {
      const live = allRegistrantsOf(request.eventId).filter((r) => registrationStatusOf(r) !== "cancelled");
      const everyone: IGuestRowResponse[] = live
        .flatMap((r) =>
          guestListOf(r).map((g) => ({
            ...toGuest(r, g),
            registrantName: r.fullName,
            referenceNo: r.referenceNo,
            batch: r.batch,
          })),
        )
        .sort((a, b) => a.registrantName.localeCompare(b.registrantName) || Number(a.id) - Number(b.id));

      const query = request.search?.trim().toLowerCase();
      const rows = everyone.filter(
        (g) =>
          (!query ||
            g.fullName.toLowerCase().includes(query) ||
            g.registrantName.toLowerCase().includes(query) ||
            g.referenceNo.toLowerCase().includes(query)) &&
          (!request.relationship || g.relationship === request.relationship) &&
          (!request.meal || g.meal === request.meal) &&
          (!request.batch || g.batch === request.batch),
      );

      const byType = new Map<string, { typeName: string; guests: number; maxGuests: number; guestFee: number }>();
      live.forEach((r) => {
        const count = guestListOf(r).length;
        const type = typeOf(r);
        if (!count) return;
        const entry = byType.get(r.type) ?? { typeName: r.type, guests: 0, maxGuests: type?.maxGuests ?? 0, guestFee: type?.guestFee ?? 0 };
        entry.guests += count;
        byType.set(r.type, entry);
      });

      const response: IGuestRowsResponse = {
        ...page(rows, request),
        summary: {
          guests: everyone.length,
          registrations: new Set(everyone.map((g) => g.registrantId)).size,
          vegetarian: everyone.filter((g) => g.meal === "vegetarian").length,
          noPork: everyone.filter((g) => g.meal === "no_pork").length,
          byType: [...byType.values()].sort((a, b) => b.guests - a.guests),
        },
      };
      return mockResponse(response);
    },

    save: (request: IGuestSaveRequest) => {
      if (!request.fullName.trim()) return mockError(400, "Enter the guest's name.");
      const found = request.id ? findGuest(request.id) : undefined;
      if (request.id && !found) return mockError(404, "That guest no longer exists.");
      const r = found?.registrant ?? findRegistrant(request.registrantId);
      if (!r) return gone();

      const fields = {
        fullName: request.fullName.trim(),
        relationship: request.relationship,
        meal: request.meal,
        mobile: clean(request.mobile),
        raffleEligible: request.raffleEligible,
      };
      const list = guestListOf(r);
      if (found) {
        setGuests(r, list.map((g) => (g === found.guest ? { ...g, ...fields } : g)));
        logActivity(r, "guest_updated", fields.fullName);
        return mockResponse(toGuest(r, r.guestList!.find((g) => g.id === found.guest.id)!));
      }

      const type = typeOf(r);
      const max = type?.maxGuests ?? 0;
      if (list.length >= max)
        return mockError(
          400,
          max === 0
            ? `${r.type} doesn't include guests. Change the registration type first.`
            : `${r.type} allows up to ${max} guests.`,
        );
      const guest: IMockGuest = { id: nextRecordId(), ...fields };
      setGuests(r, [...list, guest]);
      logActivity(r, "guest_added", guest.fullName);
      return mockResponse(toGuest(r, guest));
    },

    remove: (id: string) => {
      const found = findGuest(id);
      if (!found) return mockError(404, "That guest no longer exists.");
      const { registrant: r, guest } = found;
      setGuests(r, guestListOf(r).filter((g) => g !== guest));
      logActivity(r, "guest_removed", guest.fullName);
      return mockResponse(null);
    },
  },

  payments: {
    getRows: (request: IPaymentRowsRequest) => {
      const everything = allRegistrantsOf(request.eventId).flatMap(paymentRecordsOf);
      const query = request.search?.trim().toLowerCase();
      const rows = everything
        .filter(
          (p) =>
            (!request.status || p.status === request.status) &&
            (!request.method || p.method === request.method) &&
            (!query ||
              p.fullName.toLowerCase().includes(query) ||
              p.referenceNo.toLowerCase().includes(query) ||
              (p.reference ?? "").toLowerCase().includes(query)),
        )
        .sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));

      const count = (status: IPaymentRecordStatus) => everything.filter((p) => p.status === status).length;
      const response: IPaymentRowsResponse = {
        ...page(rows, request),
        counts: {
          all: everything.length,
          pending_verification: count("pending_verification"),
          verified: count("verified"),
          rejected: count("rejected"),
          refund_pending: count("refund_pending"),
          refunded: count("refunded"),
        },
      };
      return mockResponse(response);
    },

    record: (request: IPaymentRecordRequest) => {
      const r = findRegistrant(request.registrantId);
      if (!r) return gone();
      if (registrationStatusOf(r) === "cancelled")
        return mockError(409, "This registration is cancelled. Reinstate it before recording a payment.");
      if (!request.method) return mockError(400, "Pick how they paid.");
      if (!(request.amount > 0)) return mockError(400, "Enter the amount received.");
      if (request.method !== PaymentMethodEnum.Cash && !request.reference?.trim())
        return mockError(400, "Enter the reference number.");

      const at = now();
      const history = paymentsOf(r);
      if (r.proof) {
        history.push({
          id: r.proof.id,
          method: r.method,
          amountExpected: priceOf(r),
          amountPaid: r.proof.amountPaid,
          reference: r.proof.reference,
          paidOn: r.proof.paidOn,
          status: "rejected",
          submittedAt: r.proof.uploadedAt,
          hasProof: true,
          reviewedBy: MOCK_STAFF,
          reviewedAt: at,
          rejectionReason: "Settled by a payment recorded at the office.",
        });
        r.proof = undefined;
      }
      history.push({
        id: nextRecordId(),
        method: request.method,
        amountExpected: priceOf(r),
        amountPaid: request.amount,
        reference: clean(request.reference),
        paidOn: request.paidOn ?? today(),
        status: "verified",
        submittedAt: at,
        hasProof: false,
        loggedBy: MOCK_STAFF,
        reviewedBy: MOCK_STAFF,
        reviewedAt: at,
      });
      r.method = request.method;
      r.note = undefined;
      r.paymentStatus = undefined;
      r.verifiedAt = at;
      if (!isCheckedIn(r)) r.status = RegistrantStatusEnum.Verified;
      touch(r);
      logActivity(r, "recorded_payment", request.note?.trim() || `${formatPeso(request.amount)} · ${request.method}`);
      return mockResponse(toDetail(r));
    },

    waive: ({ registrantId, reason }: IPaymentWaiveRequest) => {
      const r = findRegistrant(registrantId);
      if (!r) return gone();
      if (!reason.trim()) return mockError(400, "Say why the fee is waived; it goes in the audit log.");
      if (registrationStatusOf(r) === "cancelled")
        return mockError(409, "This registration is cancelled. Reinstate it first.");
      const paid = paymentStatusOf(r);
      if (paid === "verified" || paid === "waived")
        return mockError(409, `Already settled: the payment is ${paid}.`);

      const at = now();
      const history = paymentsOf(r);
      if (r.proof) {
        history.push({
          id: r.proof.id,
          method: r.method,
          amountExpected: priceOf(r),
          amountPaid: r.proof.amountPaid,
          reference: r.proof.reference,
          paidOn: r.proof.paidOn,
          status: "rejected",
          submittedAt: r.proof.uploadedAt,
          hasProof: true,
          reviewedBy: MOCK_STAFF,
          reviewedAt: at,
          rejectionReason: "Fee waived by staff.",
        });
        r.proof = undefined;
      }
      r.paymentStatus = "waived";
      r.note = undefined;
      r.verifiedAt = at;
      if (!isCheckedIn(r)) r.status = RegistrantStatusEnum.Verified;
      touch(r);
      logActivity(r, "waived_payment", reason.trim());
      return mockResponse(toDetail(r));
    },

    refund: ({ paymentId, completed, reason }: IPaymentRefundRequest) => {
      const found = findPayment(paymentId);
      if (!found) return mockError(404, "That payment no longer exists.");
      const { registrant: r, payment } = found;
      if (completed && payment.status !== "verified" && payment.status !== "refund_pending")
        return mockError(409, "Only a verified payment or a pending refund can be marked refunded.");
      if (!completed && payment.status !== "verified")
        return mockError(409, "Only a verified payment can be refunded.");

      payment.status = completed ? "refunded" : "refund_pending";
      // As 03's trigger: only the newest payment sets the registrant's status.
      const newest = [...paymentsOf(r)].sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt))[0];
      if (newest === payment && !r.proof) {
        r.paymentStatus = payment.status;
        if (!isCheckedIn(r)) r.status = RegistrantStatusEnum.PendingVerification;
      }
      touch(r);
      logActivity(r, payment.status, reason?.trim() || undefined);
      return mockResponse(toDetail(r));
    },
  },
};
