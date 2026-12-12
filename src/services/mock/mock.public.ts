/**
 * The public site's half of the mock API: site content, registering, the
 * email sign-in link and the registrant's own record. It works on the same
 * in-memory registrants as the admin mock (mock.db.ts), so a registration
 * made here appears on the admin dashboard and payment queue.
 */
// The real API will send the host batch's logo as a URL; the mock bundles it.
import hostLogo from "../../assets/logo/dosmildos-2002.png";
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import type {
  IDuplicateCheckRequest,
  IPaymentReportRequest,
  IRegistrationSubmitRequest,
  ISignInLinkRequest,
} from "../../models/data/public/registration.request";
import type {
  IDuplicateCheckResponse,
  IMyPaymentStatus,
  IMyRegistrationResponse,
  IRegistrationSubmitResponse,
  ISignInLinkResponse,
} from "../../models/data/public/registration.response";
import type {
  IPublicSiteResponse,
  IRegistrationTypeResponse,
} from "../../models/data/public/site.response";
import {
  events,
  priceOf,
  registrants,
  type IMockRegistrant,
} from "./mock.db";
import { mockError, mockResponse } from "./mock.utils";

const TYPES: IRegistrationTypeResponse[] = [
  { id: "solo", name: "Alumni Only", sub: "Just you", fee: 1500, maxGuests: 0, guestFee: 0, available: true },
  { id: "guest", name: "Alumni + Guest", sub: "Up to 2 guests · ₱800 each", fee: 1500, maxGuests: 2, guestFee: 800, available: true },
  { id: "family", name: "Alumni + Family", sub: "Up to 4 · ₱600 each", fee: 1500, maxGuests: 4, guestFee: 600, available: true },
  { id: "comp", name: "Complimentary", sub: "Not available for this event", fee: 0, maxGuests: 0, guestFee: 0, available: false },
];

const GUEST_FIRST = ["Liza", "Miguel", "Ana", "Paolo", "Rosa", "Jun", "Celia", "Mark", "Bea", "Tonyo"];

const site = (): IPublicSiteResponse => {
  const live = registrants.filter((r) => r.status !== RegistrantStatusEnum.Rejected || r.proof);
  const byBatch = new Map<number, number>();
  live.forEach((r) => byBatch.set(r.batch, (byBatch.get(r.batch) ?? 0) + 1));
  const event = events[0];

  return {
    eventId: event.id,
    title: "SPCT 74th Grand Alumni Homecoming",
    theme: event.theme,
    motto: "Managlahi man ang dalan, usa’g gigikanan",
    host: { name: "Dosmildos Petreans", batch: 2002, logoUrl: hostLogo },
    pillars: ["Balik.", "Magkita.", "Magsadya."],
    startsAt: event.startsAt,
    venue: event.venue,
    venueArea: "Saint Peter’s College of Toril, Toril, Davao City",
    address: "McArthur Highway, Crossing Bayabas, Toril, Davao City, Philippines",
    registrationClosesAt: "2027-04-30T23:59:00+08:00",
    contactEmail: "alumni@spctalumni.org",
    types: TYPES,
    // Masked as in the design; the association's real numbers and QR images
    // come from the API once it exists.
    payTo: [
      { method: PaymentMethodEnum.GCash, name: "GCash", hint: "Instant", accountName: "SPCT Alumni Association", accountNo: "0917 •••• 482", copyValue: "0917 •••• 482", imageLabel: "GCASH QR" },
      { method: PaymentMethodEnum.Maya, name: "Maya", hint: "Instant", accountName: "SPCT Alumni Association", accountNo: "0918 •••• 207", copyValue: "0918 •••• 207", imageLabel: "MAYA QR" },
      { method: PaymentMethodEnum.Bank, name: "Bank deposit", hint: "1–2 days", accountName: "SPCT Alumni Assoc. · BDO", accountNo: "•••• 5530", copyValue: "•••• 5530", imageLabel: "BANK DETAILS" },
      { method: PaymentMethodEnum.Cash, name: "Cash", hint: "Alumni office", accountName: "Alumni office, Mon–Fri", accountNo: "8 AM – 5 PM", copyValue: "Alumni office, Mon–Fri, 8 AM – 5 PM", imageLabel: "OFFICE MAP" },
    ],
    stats: {
      registered: live.length,
      batches: byBatch.size,
      guests: live.reduce((sum, r) => sum + guestsOf(r).length, 0),
    },
    topBatches: [...byBatch.entries()]
      .map(([batch, alumni]) => ({ batch, alumni }))
      .sort((a, b) => b.alumni - a.alumni)
      .slice(0, 3),
    program: [
      { time: "3:00 PM", title: "Registration and check-in", place: "Gym main entrance" },
      { time: "5:00 PM", title: "Opening program", place: "Main stage" },
      { time: "6:00 PM", title: "Dinner and fellowship", place: "Gymnasium floor" },
      { time: "7:00 PM", title: "Recognition", place: "Main stage" },
      { time: "8:00 PM", title: "Entertainment", place: "Main stage" },
      { time: "9:00 PM", title: "Grand raffle", place: "Main stage" },
    ],
    news: [
      { id: "1", tag: "IMPORTANT", title: "Verify your payment early", date: "2027-04-02", excerpt: "Send your reference number and proof before 30 Apr so your QR pass is ready." },
      { id: "2", tag: "REGISTRATION", title: "1,000 Petreans are coming home", date: "2027-03-28", excerpt: "Is your batch on the leaderboard yet?" },
      { id: "3", tag: "PROGRAM", title: "The program is out", date: "2027-03-20", excerpt: "Dinner, recognition, live music and the grand raffle. See the full night." },
    ],
    sponsors: Array.from({ length: 6 }, (_, i) => ({ id: String(i + 1), name: `Sponsor ${i + 1}` })),
    batches: Array.from({ length: 50 }, (_, i) => 2024 - i),
  };
};

// ─── Derived registrant details ──────────────────────────────────────────────

const plain = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");

const contactOf = (r: IMockRegistrant) => {
  const [first, ...rest] = r.fullName.split(" ");
  return {
    email: r.email ?? `${plain(first)}.${plain(rest.join(""))}@gmail.com`,
    phone: r.phone ?? `+63 9${String(10 + (r.id % 89))} ${String(100 + ((r.id * 37) % 900))} ${String(1000 + ((r.id * 7919) % 9000))}`,
    city: r.city ?? "Davao City",
  };
};

const guestsOf = (r: IMockRegistrant): string[] => {
  if (r.guests) return r.guests;
  const last = r.fullName.split(" ").slice(1).join(" ");
  const count = r.type === "Alumni + Guest" ? 2 : r.type === "Alumni + Family" ? 3 : 0;
  return Array.from({ length: count }, (_, i) => `${GUEST_FIRST[(r.id + i) % GUEST_FIRST.length]} ${last}`);
};

export const maskEmail = (email: string) => {
  const [user, domain = ""] = email.split("@");
  return `${user.charAt(0)}••••@${domain}`;
};

const paymentStatusOf = (r: IMockRegistrant): IMyPaymentStatus => {
  if (r.status === RegistrantStatusEnum.Verified || r.status === RegistrantStatusEnum.CheckedIn)
    return "verified";
  if (r.status === RegistrantStatusEnum.Rejected) return "rejected";
  return r.proof ? "pending" : "unpaid";
};

const amountPaidOf = (r: IMockRegistrant, status: IMyPaymentStatus) => {
  if (status === "verified") return priceOf(r);
  if (status === "pending") return r.proof?.amountPaid ?? 0;
  if (status === "rejected") return r.amountPaid ?? 0;
  return 0;
};

const toMine = (r: IMockRegistrant): IMyRegistrationResponse => {
  const contact = contactOf(r);
  const status = paymentStatusOf(r);
  const event = site();
  return {
    referenceNo: r.referenceNo,
    firstName: r.fullName.split(" ")[0],
    fullName: r.fullName,
    email: contact.email,
    maskedEmail: maskEmail(contact.email),
    phone: contact.phone,
    city: contact.city,
    batch: r.batch,
    typeName: r.type,
    guests: guestsOf(r),
    amountDue: priceOf(r),
    amountPaid: amountPaidOf(r, status),
    method: status === "unpaid" ? undefined : r.method,
    paymentStatus: status,
    staffNote: status === "rejected" ? r.note : undefined,
    checkedIn: r.status === RegistrantStatusEnum.CheckedIn,
    event: {
      title: event.title,
      theme: event.theme,
      startsAt: event.startsAt,
      venue: event.venue,
      venueArea: event.venueArea,
      motto: event.motto,
    },
  };
};

const tokenFor = (r: IMockRegistrant) => {
  r.accessToken ??= `mock-${r.id}-${Math.random().toString(36).slice(2, 10)}`;
  return r.accessToken;
};

const findByEmail = (email: string) => {
  const wanted = email.trim().toLowerCase();
  return registrants.find((r) => contactOf(r).email === wanted);
};

const findByToken = (token: string | null) =>
  token ? registrants.find((r) => r.accessToken === token) : undefined;

const proofFrom = (payment: IPaymentReportRequest, id: number) => ({
  id: 9000 + id,
  amountPaid: payment.amount,
  reference: payment.reference,
  paidOn: payment.paidOn,
  uploadedAt: new Date().toISOString(),
});

const SIGNED_OUT = () => mockError(401, "Your sign-in link has expired. Ask for a new one.");

// ─── Endpoints ───────────────────────────────────────────────────────────────

export const mockPublicApi = {
  getSite: () => mockResponse(site()),

  checkDuplicate: ({ email }: IDuplicateCheckRequest): Promise<IDuplicateCheckResponse> =>
    mockResponse({ possibleDuplicate: !!findByEmail(email) }),

  submit: (request: IRegistrationSubmitRequest): Promise<IRegistrationSubmitResponse> => {
    const type = TYPES.find((t) => t.id === request.type);
    if (!type?.available) return mockError(400, "That registration type isn't available.");
    if (request.guests.length > type.maxGuests)
      return mockError(400, `${type.name} allows up to ${type.maxGuests} guests.`);
    if (!request.consents.privacy || !request.consents.terms || !request.consents.data)
      return mockError(400, "Agree to all three to submit.");

    const id = registrants.length + 1;
    const now = new Date().toISOString();
    const fullName = [request.firstName, request.middleName, request.lastName, request.suffix]
      .filter((part) => part && part !== "—")
      .join(" ");
    const registrant: IMockRegistrant = {
      id,
      referenceNo: `SPCT-27-${String(5000 + id).padStart(6, "0")}`,
      fullName: fullName.replace(/\s+/g, " ").trim(),
      batch: request.batch,
      type: type.name,
      method: request.payment?.method ?? PaymentMethodEnum.GCash,
      status: RegistrantStatusEnum.PendingVerification,
      createdAt: now,
      updatedAt: now,
      email: request.email.trim().toLowerCase(),
      phone: `${request.countryCode} ${request.mobile}`,
      city: request.city,
      guests: request.guests.map((g) => g.name),
      amountDue: type.fee + request.guests.length * type.guestFee,
      proof: request.payment ? proofFrom(request.payment, id) : undefined,
    };
    registrants.push(registrant);
    return mockResponse({ registration: toMine(registrant), accessToken: tokenFor(registrant) }, 600);
  },

  // Nothing is stored; the path is what a real upload would give back.
  uploadReceipt: (file: File) => mockResponse({ path: `incoming/mock/${file.name}` }, 300),

  sendSignInLink: ({ email }: ISignInLinkRequest): Promise<ISignInLinkResponse> => {
    const registrant = findByEmail(email);
    // The same answer whether or not the address is registered, so the form
    // can't be used to find out who registered.
    return mockResponse({
      maskedEmail: maskEmail(email.trim()),
      validMinutes: 30,
      previewToken: registrant ? tokenFor(registrant) : undefined,
    });
  },

  // The mock's link carries ?token= rather than a Supabase login.
  signInFromLink: (): Promise<string> => SIGNED_OUT(),

  getMine: (token: string | null) => {
    const registrant = findByToken(token);
    return registrant ? mockResponse(toMine(registrant)) : SIGNED_OUT();
  },

  reportPayment: (token: string | null, payment: IPaymentReportRequest) => {
    const registrant = findByToken(token);
    if (!registrant) return SIGNED_OUT();
    if (paymentStatusOf(registrant) === "verified")
      return mockError(400, "Your payment is already verified.");
    registrant.proof = proofFrom(payment, registrant.id);
    registrant.method = payment.method;
    registrant.status = RegistrantStatusEnum.PendingVerification;
    registrant.note = undefined;
    registrant.updatedAt = new Date().toISOString();
    return mockResponse(toMine(registrant), 600);
  },

  resendPass: (token: string | null) => {
    const registrant = findByToken(token);
    return registrant ? mockResponse({ maskedEmail: maskEmail(contactOf(registrant).email) }) : SIGNED_OUT();
  },

  cancel: (token: string | null) => {
    const index = registrants.findIndex((r) => r.accessToken === token);
    if (index < 0) return SIGNED_OUT();
    registrants.splice(index, 1);
    return mockResponse({ cancelled: true });
  },
};
