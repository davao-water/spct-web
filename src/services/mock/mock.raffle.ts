/**
 * The mock's raffle: the live event's prizes, its one draw session and the
 * draw history. The pool is everyone checked in (mock.checkin.ts) whom the
 * session's rules allow and who hasn't been drawn yet in this session.
 */
import type {
  IPrizeMoveRequest,
  IPrizeSaveRequest,
  IRaffleDrawRequest,
  IRaffleRedrawRequest,
  IRaffleRulesRequest,
} from "../../models/data/raffle/raffle.request";
import type {
  IRaffleDrawResponse,
  IRafflePrizeResponse,
  IRaffleRules,
  IRaffleSessionResponse,
} from "../../models/data/raffle/raffle.response";
import { checkedInPeople, setWinCheck } from "./mock.checkin";
import { imageAt } from "./mock.cms";
import { events } from "./mock.db";
import { mockError, mockResponse, seededRandom } from "./mock.utils";

const MINUTE = 60_000;
const OPERATOR = "P. Dizon";

type IMockPrize = Omit<IRafflePrizeResponse, "drawn" | "confirmed" | "image"> & { eventId: string; imagePath?: string };

interface IMockDraw extends Omit<IRaffleDrawResponse, "prizeName" | "replacesDrawNo"> {
  /** The checked-in person's key: the registrant id, or the guest id. */
  personKey: string;
  registrantId: number;
  guestId?: string;
  replacesDrawId?: string;
}

let lastId = 100;
const nextId = () => String(++lastId);

const prizes: IMockPrize[] = (
  [
    ["Rice cooker", "minor", "Bronze sponsor", 5],
    ["Gift basket", "minor", "Bayabas Bakeshop", 10],
    ["55-inch Smart TV", "major", "Gold sponsor", 2],
    ["Laptop", "major", "Petrean Builders", 1],
    ["Grand prize", "grand", undefined, 1],
  ] as const
).map(([name, tier, sponsor, quantity], i) => ({
  eventId: events[0].id,
  id: String(i + 1),
  order: i + 1,
  name,
  tier,
  sponsor,
  quantity,
}));

const session = {
  eventId: events[0].id,
  name: "Grand raffle",
  status: "live" as const,
  operator: OPERATOR,
  display: "connected" as const,
  rules: { requirePaymentVerified: true, guestsEligible: true } as IRaffleRules,
};

const draws: IMockDraw[] = [];

const live = (draw: IMockDraw) => draw.status !== "redrawn";

setWinCheck((registrantId, guestId) =>
  draws.some((d) => live(d) && d.registrantId === registrantId && d.guestId === guestId),
);

/** The pool for the next draw: checked in, allowed by the rules, never drawn this session. */
const poolOf = (eventId: string) => {
  const drawn = new Set(draws.map((d) => d.personKey));
  return checkedInPeople(eventId).filter(
    (p) =>
      !drawn.has(p.key) &&
      (!session.rules.requirePaymentVerified || p.paymentVerified) &&
      (session.rules.guestsEligible || !p.guestId),
  );
};

const pickFrom = (eventId: string, prizeId: string, random: () => number, at: number, replaces?: IMockDraw): IMockDraw | null => {
  const pool = poolOf(eventId);
  if (!pool.length) return null;
  const person = pool[Math.floor(random() * pool.length)];
  return {
    id: nextId(),
    drawNo: draws.reduce((n, d) => Math.max(n, d.drawNo), 0) + 1,
    prizeId,
    personKey: person.key,
    registrantId: person.registrantId,
    guestId: person.guestId,
    winnerName: person.name,
    guestOf: person.guestOf,
    batch: person.batch,
    referenceNo: person.referenceNo,
    drawnAt: new Date(at).toISOString(),
    poolSize: pool.length,
    operator: OPERATOR,
    status: "awaiting",
    replacesDrawId: replaces?.id,
  };
};

/**
 * The design's night so far: the rice cookers and gift baskets given out,
 * and one TV drawn twice because the first winner wasn't there. Seeded on
 * first use, once the check-ins exist to draw from.
 */
let seeded = false;
const seed = () => {
  if (seeded) return;
  seeded = true;
  const random = seededRandom(1211);
  const start = Date.now() - 40 * MINUTE;
  const plan: [string, number][] = [["1", 5], ["2", 10], ["3", 1]];
  plan.forEach(([prizeId, count]) => {
    for (let i = 0; i < count; i += 1) {
      const draw = pickFrom(session.eventId, prizeId, random, start + draws.length * 2 * MINUTE);
      if (!draw) return;
      draws.push(draw);
      if (prizeId === "3") {
        draw.status = "redrawn";
        draw.redrawReason = "Winner not present";
        const again = pickFrom(session.eventId, prizeId, random, start + draws.length * 2 * MINUTE, draw);
        if (again) draws.push({ ...again, status: "confirmed" });
      } else {
        draw.status = "confirmed";
      }
    }
  });
};

const toPrize = (p: IMockPrize): IRafflePrizeResponse => {
  const mine = draws.filter((d) => d.prizeId === p.id);
  return {
    id: p.id,
    order: p.order,
    name: p.name,
    tier: p.tier,
    sponsor: p.sponsor,
    quantity: p.quantity,
    drawn: mine.filter(live).length,
    confirmed: mine.filter((d) => d.status === "confirmed").length,
    image: imageAt(p.imagePath),
  };
};

const toDraw = (d: IMockDraw): IRaffleDrawResponse => ({
  id: d.id,
  drawNo: d.drawNo,
  prizeId: d.prizeId,
  prizeName: prizes.find((p) => p.id === d.prizeId)?.name ?? "Removed prize",
  winnerName: d.winnerName,
  guestOf: d.guestOf,
  batch: d.batch,
  referenceNo: d.referenceNo,
  drawnAt: d.drawnAt,
  poolSize: d.poolSize,
  operator: d.operator,
  status: d.status,
  redrawReason: d.redrawReason,
  replacesDrawNo: draws.find((x) => x.id === d.replacesDrawId)?.drawNo,
});

const prizesOf = (eventId: string) => prizes.filter((p) => p.eventId === eventId).sort((a, b) => a.order - b.order);

const isLive = (eventId: string) => eventId === session.eventId;

export const mockRaffleApi = {
  getSession: (eventId: string) => {
    if (isLive(eventId)) seed();
    const response: IRaffleSessionResponse = isLive(eventId)
      ? {
          name: session.name,
          status: session.status,
          operator: session.operator,
          display: session.display,
          rules: session.rules,
          pool: poolOf(eventId).length,
          prizes: prizesOf(eventId).map(toPrize),
          draws: [...draws].sort((a, b) => b.drawNo - a.drawNo).map(toDraw),
        }
      : {
          name: "Raffle",
          status: "not_started",
          display: "disconnected",
          rules: { requirePaymentVerified: true, guestsEligible: true },
          pool: 0,
          prizes: prizesOf(eventId).map(toPrize),
          draws: [],
        };
    return mockResponse(response);
  },

  saveRules: ({ eventId, requirePaymentVerified, guestsEligible }: IRaffleRulesRequest) => {
    if (!isLive(eventId)) return mockError(409, "This event has no draw session.");
    session.rules = { requirePaymentVerified, guestsEligible };
    return mockResponse(null);
  },

  draw: ({ eventId, prizeId }: IRaffleDrawRequest) => {
    if (!isLive(eventId)) return mockError(409, "This event has no draw session.");
    seed();
    const prize = prizes.find((p) => p.id === prizeId && p.eventId === eventId);
    if (!prize) return mockError(404, "That prize no longer exists.");
    if (draws.some((d) => d.status === "awaiting"))
      return mockError(409, "Confirm or redraw the winner on display first.");
    if (draws.filter((d) => d.prizeId === prizeId && live(d)).length >= prize.quantity)
      return mockError(409, `Every ${prize.name} has been drawn.`);
    const draw = pickFrom(eventId, prizeId, Math.random, Date.now());
    if (!draw) return mockError(409, "No one is left in the pool.");
    draws.push(draw);
    return mockResponse(toDraw(draw));
  },

  confirm: (drawId: string) => {
    const draw = draws.find((d) => d.id === drawId);
    if (!draw) return mockError(404, "That draw no longer exists.");
    if (draw.status !== "awaiting") return mockError(409, "Only the winner on display can be confirmed.");
    draw.status = "confirmed";
    return mockResponse(toDraw(draw));
  },

  redraw: ({ drawId, reason }: IRaffleRedrawRequest) => {
    const draw = draws.find((d) => d.id === drawId);
    if (!draw) return mockError(404, "That draw no longer exists.");
    if (draw.status !== "awaiting") return mockError(409, "Only the winner on display can be redrawn.");
    if (!reason.trim()) return mockError(422, "Say why the prize is drawn again.");
    // Set aside first so the absent winner is out of the pool, and put back if no one is left.
    draw.status = "redrawn";
    draw.redrawReason = reason.trim();
    const again = pickFrom(session.eventId, draw.prizeId, Math.random, Date.now(), draw);
    if (!again) {
      draw.status = "awaiting";
      draw.redrawReason = undefined;
      return mockError(409, "No one else is left in the pool.");
    }
    draws.push(again);
    return mockResponse(toDraw(again));
  },

  undo: (drawId: string) => {
    const index = draws.findIndex((d) => d.id === drawId);
    if (index < 0) return mockError(404, "That draw no longer exists.");
    if (draws[index].status === "redrawn") return mockError(409, "A redrawn pick is already set aside.");
    draws.splice(index, 1);
    return mockResponse(null);
  },

  prizes: {
    getAll: (eventId: string) => {
      if (isLive(eventId)) seed();
      return mockResponse(prizesOf(eventId).map(toPrize));
    },

    save: ({ eventId, id, name, tier, sponsor, quantity, imagePath }: IPrizeSaveRequest) => {
      if (!name.trim()) return mockError(422, "Name the prize.");
      if (!Number.isInteger(quantity) || quantity < 1) return mockError(422, "Give at least one.");
      const fields = { name: name.trim(), tier, sponsor: sponsor?.trim() || undefined, quantity, imagePath };
      if (!id) {
        const prize: IMockPrize = {
          eventId,
          id: nextId(),
          order: prizesOf(eventId).reduce((n, p) => Math.max(n, p.order), 0) + 1,
          ...fields,
        };
        prizes.push(prize);
        return mockResponse(toPrize(prize));
      }
      const prize = prizes.find((p) => p.id === id);
      if (!prize) return mockError(404, "That prize no longer exists.");
      const drawn = draws.filter((d) => d.prizeId === id && live(d)).length;
      if (quantity < drawn) return mockError(422, `${drawn} already drawn; the quantity can’t go below that.`);
      Object.assign(prize, fields);
      return mockResponse(toPrize(prize));
    },

    move: ({ id, direction }: IPrizeMoveRequest) => {
      const prize = prizes.find((p) => p.id === id);
      if (!prize) return mockError(404, "That prize no longer exists.");
      const list = prizesOf(prize.eventId);
      const other = list[list.indexOf(prize) + (direction === "up" ? -1 : 1)];
      if (other) [prize.order, other.order] = [other.order, prize.order];
      return mockResponse(null);
    },

    remove: (id: string) => {
      const prize = prizes.find((p) => p.id === id);
      if (!prize) return mockError(404, "That prize no longer exists.");
      if (draws.some((d) => d.prizeId === id)) return mockError(409, "Prizes already drawn can’t be removed.");
      prizes.splice(prizes.indexOf(prize), 1);
      prizesOf(prize.eventId).forEach((p, i) => (p.order = i + 1));
      return mockResponse(null);
    },
  },
};
