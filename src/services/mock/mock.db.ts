/**
 * In-memory stand-in for the SPCT event API, so the admin screens work before
 * the backend exists. Services call these functions where they will later call
 * axios; nothing outside `services/` should import this file. Data is generated
 * from a fixed seed, so it is the same on every load, and changes (approving a
 * payment, say) last until the page is reloaded.
 *
 * Only the live event has registrants; any other event comes back empty.
 * The public site's endpoints (mock.public.ts) read and write the same
 * registrants, so a registration made on the site shows up in the admin.
 */
import dayjs from "dayjs";
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import type { IDashboardSummaryResponse } from "../../models/data/dashboard/dashboard.response";
import type { IEventResponse } from "../../models/data/event/event.response";
import type { INotificationResponse } from "../../models/data/notification/notification.response";
import type {
  IPaymentQueueRequest,
  IPaymentReviewRequest,
} from "../../models/data/payment/payment.request";
import type {
  IPaymentProofResponse,
  IPaymentQueueResponse,
} from "../../models/data/payment/payment.response";
import type {
  IBatchListRequest,
  IRegistrantListRequest,
} from "../../models/data/registrant/registrant.request";
import type { IDashboardSummaryRequest } from "../../models/data/dashboard/dashboard.request";
import type {
  IBatchResponse,
  IDepartment,
  IGuestRelationship,
  IMeal,
  IRegistrantListItemResponse,
  IRegistrantListResponse,
} from "../../models/data/registrant/registrant.response";
import { formatPeso, formatShortDate } from "../../utils/format.utils";
import { mockError, mockResponse, seededRandom } from "./mock.utils";

const MINUTE = 60_000;
const DAY = 86_400_000;
const NOW = Date.now();
const ago = (ms: number) => new Date(NOW - ms).toISOString();

/** What seeded registrants owe, by type; new registrations carry their own. */
export const PRICES: Record<string, number> = {
  "Alumni Only": 1500,
  "Alumni + Guest": 3100,
  "Alumni + Family": 4600,
};

export interface IMockProof {
  id: number;
  amountPaid: number;
  reference: string;
  paidOn: string;
  uploadedAt: string;
}

/** A closed payment record; the one waiting for review is the registrant's `proof`. */
export interface IMockPayment {
  id: number;
  method: PaymentMethodEnum;
  amountExpected: number;
  amountPaid: number;
  reference?: string;
  paidOn?: string;
  status: "verified" | "rejected" | "refund_pending" | "refunded";
  submittedAt: string;
  hasProof: boolean;
  loggedBy?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface IMockGuest {
  id: number;
  fullName: string;
  relationship: IGuestRelationship;
  meal: IMeal;
  mobile?: string;
  raffleEligible: boolean;
}

export interface IMockActivity {
  id: number;
  action: string;
  by?: string;
  at: string;
  details?: string;
}

/** The form fields seeded rows don't carry; read through mock.registrants.ts. */
export interface IMockProfile {
  firstName: string;
  middleName?: string;
  lastName: string;
  suffix?: string;
  nickname?: string;
  country?: string;
  department?: IDepartment;
  program?: string;
  studentNo?: string;
  showOnBatch: boolean;
  shirtSize?: string;
  meal?: IMeal;
  accessibility?: string;
  instructions?: string;
}

export interface IMockRegistrant {
  id: number;
  referenceNo: string;
  fullName: string;
  batch: number;
  type: string;
  method: PaymentMethodEnum;
  status: RegistrantStatusEnum;
  createdAt: string;
  updatedAt: string;
  verifiedAt?: string;
  gate?: string;
  note?: string;
  proof?: IMockProof;
  // Public-site fields. Seeded rows derive them (see contactOf / guestsOf).
  email?: string;
  phone?: string;
  city?: string;
  guests?: string[];
  amountDue?: number;
  /** What a rejected payment was for, so the registrant can see the gap. */
  amountPaid?: number;
  /** The token that opens this registrant's My Registration. */
  accessToken?: string;
  // Staff screens (mock.registrants.ts). Seeded rows leave them out and
  // derive them from the fields above until staff change something.
  /** Set by staff; otherwise derived from the payment. */
  registrationStatus?: "pending" | "confirmed" | "cancelled";
  /** Payment states `status` can't express. */
  paymentStatus?: "waived" | "refund_pending" | "refunded";
  payments?: IMockPayment[];
  guestList?: IMockGuest[];
  activity?: IMockActivity[];
  profile?: IMockProfile;
}

// ─── Seed data ───────────────────────────────────────────────────────────────

const rand = seededRandom(2027);
const pick = <T>(items: readonly T[]) => items[Math.floor(rand() * items.length)];
const digits = (count: number) =>
  Array.from({ length: count }, () => Math.floor(rand() * 10)).join("");

const FIRST_NAMES = [
  "Angelica", "Benjie", "Carlo", "Daisy", "Edgar", "Fe", "Gilbert", "Hazel",
  "Ivan", "Jocelyn", "Kristine", "Leo", "Marites", "Nestor", "Olivia", "Paolo",
  "Queenie", "Rodel", "Sheila", "Teodoro", "Ursula", "Vicente", "Wilma",
  "Xander", "Yolanda", "Zaldy", "Arnel", "Bea", "Cyrus", "Dindo", "Elena",
  "Francis", "Gemma", "Honey", "Jun", "Karen", "Lito", "Mylene", "Nonoy", "Pia",
];

const LAST_NAMES = [
  "Abellana", "Bacalso", "Cabahug", "Dalisay", "Enriquez", "Fuentes",
  "Galagar", "Herrera", "Ilagan", "Jumawan", "Lacson", "Lumbab", "Macaraeg",
  "Navarro", "Omandam", "Pacquiao", "Quijano", "Rosales", "Sumalinog",
  "Tabanao", "Ubaldo", "Villanueva", "Yap", "Zamora", "Alcantara", "Bongcac",
  "Cabardo", "Dumdum", "Españo", "Garces", "Labrador", "Manlangit", "Ochoa",
  "Paredes", "Rabe", "Sarabia", "Tumulak", "Uy", "Velasco", "Ybañez",
];

const REJECT_NOTES = [
  "Receipt is unreadable",
  "Reference already used",
  "Paid to the wrong account",
  "Amount short ₱100",
];

/** The rows the design shows first, kept so the screen matches it. */
const DESIGN_ROWS: Omit<IMockRegistrant, "id" | "createdAt">[] = [
  {
    referenceNo: "SPCT-27-000482", fullName: "Raymond Sunga", batch: 2002,
    type: "Alumni + Guest", method: PaymentMethodEnum.GCash,
    status: RegistrantStatusEnum.PendingVerification, updatedAt: ago(2 * MINUTE),
    proof: { id: 0, amountPaid: 3000, reference: "5012 384 920117", paidOn: ago(3 * DAY + 2 * MINUTE), uploadedAt: ago(3 * DAY) },
  },
  {
    referenceNo: "SPCT-27-000298", fullName: "Grace Lumbab", batch: 2002,
    type: "Alumni + Guest", method: PaymentMethodEnum.Maya,
    status: RegistrantStatusEnum.CheckedIn, updatedAt: ago(1 * MINUTE),
    verifiedAt: ago(40 * DAY), gate: "Gate A",
  },
  {
    referenceNo: "SPCT-27-000117", fullName: "Carmela Sunga-Reyes", batch: 1998,
    type: "Alumni + Family", method: PaymentMethodEnum.Maya,
    status: RegistrantStatusEnum.PendingVerification, updatedAt: ago(14 * MINUTE),
    proof: { id: 0, amountPaid: 4600, reference: "0291 774 105562", paidOn: ago(2 * DAY + 5 * MINUTE), uploadedAt: ago(2 * DAY) },
  },
  {
    referenceNo: "SPCT-27-000233", fullName: "Ana Villanueva", batch: 1998,
    type: "Alumni Only", method: PaymentMethodEnum.GCash,
    status: RegistrantStatusEnum.Verified, updatedAt: ago(81 * DAY), verifiedAt: ago(81 * DAY),
  },
  {
    referenceNo: "SPCT-27-000361", fullName: "Mark Dela Peña", batch: 2002,
    type: "Alumni Only", method: PaymentMethodEnum.GCash,
    status: RegistrantStatusEnum.CheckedIn, updatedAt: ago(4 * MINUTE),
    verifiedAt: ago(55 * DAY), gate: "Gate B",
  },
  {
    referenceNo: "SPCT-27-000910", fullName: "Jose Abad", batch: 1998,
    type: "Alumni + Guest", method: PaymentMethodEnum.Bank,
    status: RegistrantStatusEnum.Rejected, updatedAt: ago(1 * DAY), note: "Amount short ₱100",
    amountPaid: 3000,
  },
  {
    referenceNo: "SPCT-27-000511", fullName: "Liezl Omandam", batch: 2002,
    type: "Alumni + Guest", method: PaymentMethodEnum.Maya,
    status: RegistrantStatusEnum.Verified, updatedAt: ago(91 * DAY), verifiedAt: ago(91 * DAY),
  },
  {
    referenceNo: "SPCT-27-000154", fullName: "Noel Abellana", batch: 1998,
    type: "Alumni Only", method: PaymentMethodEnum.Cash,
    status: RegistrantStatusEnum.CheckedIn, updatedAt: ago(6 * MINUTE),
    verifiedAt: ago(6 * MINUTE), gate: "Desk",
  },
];

/** How many registrants end up in each status, design rows included. */
const STATUS_TOTALS: Record<RegistrantStatusEnum, number> = {
  [RegistrantStatusEnum.CheckedIn]: 842,
  [RegistrantStatusEnum.Verified]: 190,
  [RegistrantStatusEnum.PendingVerification]: 210,
  [RegistrantStatusEnum.Rejected]: 8,
};

/** Pending registrants who have uploaded a receipt, design rows included. */
const PROOFS_WAITING = 74;

const pickMethod = (): PaymentMethodEnum => {
  const roll = rand();
  if (roll < 0.55) return PaymentMethodEnum.GCash;
  if (roll < 0.75) return PaymentMethodEnum.Maya;
  if (roll < 0.9) return PaymentMethodEnum.Bank;
  return PaymentMethodEnum.Cash;
};

const pickType = () => {
  const roll = rand();
  if (roll < 0.55) return "Alumni Only";
  if (roll < 0.85) return "Alumni + Guest";
  return "Alumni + Family";
};

const pickGate = () => {
  const roll = rand();
  if (roll < 0.6) return "Gate A";
  if (roll < 0.96) return "Gate B";
  return "Desk";
};

const seedRegistrants = (): IMockRegistrant[] => {
  const remaining = { ...STATUS_TOTALS };
  DESIGN_ROWS.forEach((row) => (remaining[row.status] -= 1));

  const statuses = (Object.keys(remaining) as RegistrantStatusEnum[]).flatMap(
    (status) => Array<RegistrantStatusEnum>(remaining[status]).fill(status),
  );
  for (let i = statuses.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [statuses[i], statuses[j]] = [statuses[j], statuses[i]];
  }

  let proofsLeft = PROOFS_WAITING - DESIGN_ROWS.filter((row) => row.proof).length;

  const generated = statuses.map((status, index): Omit<IMockRegistrant, "id"> => {
    const method = pickMethod();
    const type = pickType();
    const row: Omit<IMockRegistrant, "id"> = {
      referenceNo: `SPCT-27-${String(1001 + index).padStart(6, "0")}`,
      fullName: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      batch: 1975 + Math.floor(rand() * 50),
      type,
      method,
      status,
      createdAt: ago(rand() * 95 * DAY),
      updatedAt: "",
    };

    switch (status) {
      case RegistrantStatusEnum.CheckedIn:
        // Weighted toward the last few minutes: the gate is getting busier.
        row.updatedAt = ago(rand() ** 1.6 * 120 * MINUTE);
        row.verifiedAt = ago((rand() < 0.03 ? rand() * 0.9 : 1 + rand() * 80) * DAY);
        row.gate = pickGate();
        break;
      case RegistrantStatusEnum.Verified:
        row.verifiedAt = ago((rand() < 0.08 ? rand() * 0.9 : 1 + rand() * 80) * DAY);
        row.updatedAt = row.verifiedAt;
        break;
      case RegistrantStatusEnum.Rejected:
        row.updatedAt = ago(rand() * 5 * DAY);
        row.note = pick(REJECT_NOTES);
        row.amountPaid = PRICES[type] - (row.note.includes("short") ? 100 : 0);
        break;
      default: {
        row.updatedAt = ago(rand() * 3 * DAY);
        if (proofsLeft > 0 && method !== PaymentMethodEnum.Cash) {
          proofsLeft -= 1;
          const uploadedAt = ago(rand() * 2.9 * DAY);
          row.updatedAt = uploadedAt;
          row.proof = {
            id: 0,
            amountPaid: rand() < 0.1 ? PRICES[type] - 100 : PRICES[type],
            reference: `${digits(4)} ${digits(3)} ${digits(6)}`,
            paidOn: uploadedAt,
            uploadedAt,
          };
        }
      }
    }
    return row;
  });

  const all = [
    ...DESIGN_ROWS.map((row) => ({ ...row, createdAt: ago(20 * DAY) })),
    ...generated,
  ];
  return all.map((row, index) => ({
    ...row,
    id: index + 1,
    proof: row.proof && { ...row.proof, id: 5000 + index + 1 },
  }));
};

export const registrants: IMockRegistrant[] = seedRegistrants();

// Raymond is the design's sample registrant; his guests are named in it.
registrants[0].guests = ["Liza Sunga", "Miguel Sunga"];

export const events: IEventResponse[] = [
  {
    id: "1",
    name: "74th Grand Alumni Homecoming",
    theme: "Indak Mindanao",
    // Date only: the poster announces the day but not yet the time.
    startsAt: "2027-05-16",
    venue: "Saint Peter’s College of Toril",
    status: "live",
    gatesOpen: true,
    capacity: 1500,
  },
  {
    id: "2",
    name: "2025 Grand Alumni Homecoming",
    theme: "Balik Toril",
    startsAt: "2025-12-13T15:00:00+08:00",
    venue: "SPCT Gymnasium",
    status: "closed",
    gatesOpen: false,
    capacity: 1200,
  },
];

const notifications: INotificationResponse[] = [
  {
    id: "1",
    title: "12 new payment proofs",
    body: "Uploaded in the last hour. Oldest is waiting 3 days.",
    createdAt: ago(8 * MINUTE),
    read: false,
  },
  {
    id: "2",
    title: "Gate B scanner reconnected",
    body: "It was offline for 2 minutes; 6 check-ins synced.",
    createdAt: ago(21 * MINUTE),
    read: false,
  },
  {
    id: "3",
    title: "Raffle draw at 10:30 PM",
    body: "Open Raffle Control 10 minutes before to test the display.",
    createdAt: ago(45 * MINUTE),
    read: false,
  },
  {
    id: "4",
    title: "Capacity at 80%",
    body: "1,200 of 1,500 seats taken.",
    createdAt: ago(2 * DAY),
    read: true,
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Every registrant of one event, cancelled ones included: the generated ones
 * belong to the live event.
 */
export const allRegistrantsOf = (eventId: string) => (eventId === events[0].id ? registrants : []);

/** The event's live registrations: what the dashboard and payment queue count. */
const registrantsOf = (eventId: string) =>
  allRegistrantsOf(eventId).filter((r) => r.registrationStatus !== "cancelled");

/** New ids never reuse a deleted one's. */
export const nextRegistrantId = () => registrants.reduce((max, r) => Math.max(max, r.id), 0) + 1;

let lastRecordId = 20_000;
/** Ids for payments, guests and activity; above the seeded proof ids. */
export const nextRecordId = () => (lastRecordId += 1);

/** Who the mock says did a staff action. */
export const MOCK_STAFF = "You";

export const logActivity = (registrant: IMockRegistrant, action: string, details?: string, by = MOCK_STAFF) => {
  registrant.activity = [
    ...(registrant.activity ?? []),
    { id: nextRecordId(), action, by, at: new Date().toISOString(), details },
  ];
};

/**
 * A registrant's closed payments. Seeded rows have none stored, so the first
 * call writes one from their status (a verified or rejected payment). Call it
 * before changing a registrant's payment, so that record reflects the state
 * before the change.
 */
export const paymentsOf = (registrant: IMockRegistrant): IMockPayment[] => {
  if (registrant.payments) return registrant.payments;
  registrant.payments = [];
  const expected = priceOf(registrant);
  const isCash = registrant.method === PaymentMethodEnum.Cash;
  const reference = isCash
    ? undefined
    : `${String((registrant.id * 7919) % 10000).padStart(4, "0")} ${String((registrant.id * 31) % 1000).padStart(3, "0")} ${100000 + registrant.id * 17}`;
  const verified =
    registrant.status === RegistrantStatusEnum.Verified || registrant.status === RegistrantStatusEnum.CheckedIn;
  if (verified || registrant.status === RegistrantStatusEnum.Rejected) {
    const reviewedAt = registrant.verifiedAt ?? registrant.updatedAt;
    const submittedAt = new Date(Date.parse(reviewedAt) - 6 * 3_600_000).toISOString();
    registrant.payments.push({
      id: nextRecordId(),
      method: registrant.method,
      amountExpected: expected,
      amountPaid: verified ? expected : registrant.amountPaid ?? expected,
      reference,
      paidOn: submittedAt,
      status: verified ? "verified" : "rejected",
      submittedAt,
      hasProof: !isCash,
      loggedBy: isCash ? "Alumni office" : undefined,
      reviewedBy: "Finance team",
      reviewedAt,
      rejectionReason: verified ? undefined : registrant.note,
    });
    registrant.activity = [
      ...(registrant.activity ?? []),
      {
        id: nextRecordId(),
        action: isCash && verified ? "recorded_payment" : verified ? "verified_payment" : "rejected_payment",
        by: "Finance team",
        at: reviewedAt,
        details: verified ? undefined : registrant.note,
      },
    ];
  }
  return registrant.payments;
};

export const priceOf = (registrant: IMockRegistrant) =>
  registrant.amountDue ?? PRICES[registrant.type] ?? 0;

const isConfirmed = (registrant: IMockRegistrant) =>
  registrant.status === RegistrantStatusEnum.Verified ||
  registrant.status === RegistrantStatusEnum.CheckedIn;

export const toListItem = (registrant: IMockRegistrant): IRegistrantListItemResponse => ({
  id: String(registrant.id),
  referenceNo: registrant.referenceNo,
  fullName: registrant.fullName,
  batch: registrant.batch,
  type: registrant.type,
  method: registrant.method,
  amount: registrant.proof?.amountPaid ?? priceOf(registrant),
  status: registrant.status,
  updatedAt: registrant.updatedAt,
  gate: registrant.gate,
  note: registrant.note,
  proofId: registrant.proof && String(registrant.proof.id),
});

const ACCOUNTS: Record<PaymentMethodEnum, { account: string; label: string }> = {
  [PaymentMethodEnum.GCash]: { account: "0917 ••• 4821", label: "Official alumni GCash" },
  [PaymentMethodEnum.Maya]: { account: "0998 ••• 1306", label: "Official alumni Maya" },
  [PaymentMethodEnum.Bank]: { account: "BPI ••• 2210", label: "Official alumni bank account" },
  [PaymentMethodEnum.Cash]: { account: "—", label: "Paid at the desk" },
};

const toProof = (registrant: IMockRegistrant, proof: IMockProof): IPaymentProofResponse => {
  const expected = priceOf(registrant);
  const short = expected - proof.amountPaid;
  const [firstName, lastName = ""] = registrant.fullName.split(" ");
  const account = ACCOUNTS[registrant.method];
  return {
    id: String(proof.id),
    registrantId: String(registrant.id),
    referenceNo: registrant.referenceNo,
    fullName: registrant.fullName,
    batch: registrant.batch,
    type: registrant.type,
    method: registrant.method,
    amountPaid: proof.amountPaid,
    amountExpected: expected,
    reference: proof.reference,
    paidOn: proof.paidOn,
    account: account.account,
    fileName: `${registrant.method.toLowerCase()}-receipt.jpg`,
    uploadedAt: proof.uploadedAt,
    checks: [
      {
        field: "Amount",
        onReceipt: formatPeso(proof.amountPaid),
        ourRecord: short > 0 ? `${formatPeso(expected)} expected` : "Matches",
        ok: short <= 0,
      },
      { field: "Reference", onReceipt: proof.reference, ourRecord: "Unique in system", ok: true },
      {
        field: "Name",
        onReceipt: `${firstName} ${lastName.charAt(0)}.`,
        ourRecord: registrant.fullName,
        ok: true,
      },
      { field: "Paid on", onReceipt: formatShortDate(proof.paidOn), ourRecord: "Within window", ok: true },
      { field: "Account", onReceipt: account.account, ourRecord: account.label, ok: true },
    ],
    warning:
      short > 0
        ? `${formatPeso(short)} short. ${registrant.type} is ${formatPeso(expected)}. Approve only if the balance is paid at the desk.`
        : undefined,
  };
};

const matchesSearch = (registrant: IMockRegistrant, search?: string) => {
  const query = search?.trim().toLowerCase();
  if (!query) return true;
  return (
    registrant.fullName.toLowerCase().includes(query) ||
    registrant.referenceNo.toLowerCase().includes(query) ||
    String(registrant.id) === query
  );
};

// ─── Endpoints ───────────────────────────────────────────────────────────────

export const mockApi = {
  events: {
    getAll: () => mockResponse(events),
  },

  dashboard: {
    getSummary: ({ eventId }: IDashboardSummaryRequest) => {
      const registrants = registrantsOf(eventId);
      const now = Date.now();
      const confirmed = registrants.filter(isConfirmed);
      const checkedIn = registrants.filter((r) => r.status === RegistrantStatusEnum.CheckedIn);
      const waiting = registrants.filter((r) => r.proof);

      // Check-ins per minute in 4-minute buckets over the last hour.
      const lastHour = Array.from({ length: 15 }, (_, bucket) => {
        const from = now - (60 - bucket * 4) * MINUTE;
        const to = from + 4 * MINUTE;
        const count = checkedIn.filter((r) => {
          const at = Date.parse(r.updatedAt);
          return at >= from && at < to;
        }).length;
        return Math.round(count / 4);
      });

      const gates = new Map<string, number>();
      checkedIn.forEach((r) => gates.set(r.gate ?? "Desk", (gates.get(r.gate ?? "Desk") ?? 0) + 1));

      const summary: IDashboardSummaryResponse = {
        registrations: {
          total: registrants.length,
          capacity: events.find((e) => e.id === eventId)?.capacity ?? 0,
          thisWeek: registrants.filter((r) => now - Date.parse(r.createdAt) < 7 * DAY).length,
        },
        payments: {
          confirmed: confirmed.length,
          pending: registrants.length - confirmed.length,
        },
        revenue: {
          collected: confirmed.reduce((sum, r) => sum + priceOf(r), 0),
          today: confirmed
            .filter((r) => r.verifiedAt && now - Date.parse(r.verifiedAt) < DAY)
            .reduce((sum, r) => sum + priceOf(r), 0),
          awaitingAmount: waiting.reduce((sum, r) => sum + (r.proof?.amountPaid ?? 0), 0),
          awaitingProofs: waiting.length,
        },
        checkIn: {
          perMinute: lastHour[lastHour.length - 1] ?? 0,
          lastHour,
          total: checkedIn.length,
          byGate: [...gates.entries()]
            .map(([gate, count]) => ({ gate, count }))
            .sort((a, b) => b.count - a.count),
        },
        syncedAt: new Date(now).toISOString(),
      };
      return mockResponse(summary);
    },
  },

  registrants: {
    getAll: (request: IRegistrantListRequest) => {
      const batches = request.batches?.length ? new Set(request.batches) : undefined;
      const filtered = registrantsOf(request.eventId).filter(
        (r) => matchesSearch(r, request.search) && (!batches || batches.has(r.batch)),
      );

      const counts: IRegistrantListResponse["counts"] = {
        all: filtered.length,
        [RegistrantStatusEnum.PendingVerification]: 0,
        [RegistrantStatusEnum.Verified]: 0,
        [RegistrantStatusEnum.CheckedIn]: 0,
        [RegistrantStatusEnum.Rejected]: 0,
      };
      filtered.forEach((r) => (counts[r.status] += 1));

      const rows = filtered
        .filter((r) => !request.status || r.status === request.status)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      const start = (request.page - 1) * request.pageSize;

      const response: IRegistrantListResponse = {
        items: rows.slice(start, start + request.pageSize).map(toListItem),
        total: rows.length,
        page: request.page,
        pageSize: request.pageSize,
        counts,
      };
      return mockResponse(response);
    },

    getBatches: ({ eventId }: IBatchListRequest) => {
      const counts = new Map<number, number>();
      registrantsOf(eventId).forEach((r) => counts.set(r.batch, (counts.get(r.batch) ?? 0) + 1));
      const batches: IBatchResponse[] = [...counts.entries()]
        .map(([batch, count]) => ({ batch, registrants: count }))
        .sort((a, b) => b.batch - a.batch);
      return mockResponse(batches);
    },
  },

  payments: {
    getQueue: (request: IPaymentQueueRequest) => {
      const waiting = registrantsOf(request.eventId)
        .filter((r) => r.proof)
        .sort((a, b) => Date.parse(a.proof!.uploadedAt) - Date.parse(b.proof!.uploadedAt));

      const counts: IPaymentQueueResponse["counts"] = { all: waiting.length };
      waiting.forEach((r) => (counts[r.method] = (counts[r.method] ?? 0) + 1));

      const response: IPaymentQueueResponse = {
        items: waiting
          .filter((r) => !request.method || r.method === request.method)
          .map((r) => toProof(r, r.proof!)),
        counts,
      };
      return mockResponse(response);
    },

    review: (request: IPaymentReviewRequest) => {
      const registrant = registrants.find((r) => r.proof && String(r.proof.id) === request.proofId);
      if (!registrant) {
        return mockError(404, "That payment was already reviewed by someone else.");
      }
      const note = request.note?.trim();
      if (request.decision === "reject" && !note) {
        return mockError(400, "Add a note so the registrant knows what to fix.");
      }

      const at = new Date().toISOString();
      const proof = registrant.proof!;
      paymentsOf(registrant).push({
        // The proof's id, so a link to it still finds the record.
        id: proof.id,
        method: registrant.method,
        amountExpected: priceOf(registrant),
        amountPaid: proof.amountPaid,
        reference: proof.reference,
        paidOn: proof.paidOn,
        status: request.decision === "approve" ? "verified" : "rejected",
        submittedAt: proof.uploadedAt,
        hasProof: true,
        reviewedBy: MOCK_STAFF,
        reviewedAt: at,
        rejectionReason: request.decision === "reject" ? note : undefined,
      });
      logActivity(registrant, request.decision === "approve" ? "verified_payment" : "rejected_payment", note);
      registrant.paymentStatus = undefined;
      registrant.proof = undefined;
      registrant.updatedAt = at;
      if (request.decision === "approve") {
        registrant.status = RegistrantStatusEnum.Verified;
        registrant.verifiedAt = at;
        registrant.note = undefined;
      } else {
        registrant.status = RegistrantStatusEnum.Rejected;
        registrant.note = note;
        registrant.amountPaid = proof.amountPaid;
      }
      return mockResponse(toListItem(registrant));
    },
  },

  notifications: {
    getAll: () =>
      mockResponse(
        [...notifications].sort((a, b) => dayjs(b.createdAt).diff(dayjs(a.createdAt))),
      ),

    markAllRead: () => {
      notifications.forEach((n) => (n.read = true));
      return mockResponse(undefined);
    },
  },
};
