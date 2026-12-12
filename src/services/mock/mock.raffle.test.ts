import { describe, expect, it } from "vitest";
import { mockCheckInApi } from "./mock.checkin";
import { mockRaffleApi } from "./mock.raffle";

const EVENT = "1";

describe("mock raffle", () => {
  it("adds, edits, reorders and removes a prize, but keeps drawn ones", async () => {
    const added = await mockRaffleApi.prizes.save({ eventId: EVENT, name: "Bike", tier: "minor", quantity: 2 });
    let list = await mockRaffleApi.prizes.getAll(EVENT);
    expect(list[list.length - 1]).toMatchObject({ id: added.id, order: list.length, drawn: 0 });

    await mockRaffleApi.prizes.save({ eventId: EVENT, id: added.id, name: "Mountain bike", tier: "major", sponsor: "Gold sponsor", quantity: 3 });
    await mockRaffleApi.prizes.move({ id: added.id, direction: "up" });
    list = await mockRaffleApi.prizes.getAll(EVENT);
    expect(list[list.length - 2]).toMatchObject({ id: added.id, name: "Mountain bike", quantity: 3 });

    await mockRaffleApi.prizes.remove(added.id);
    list = await mockRaffleApi.prizes.getAll(EVENT);
    expect(list.some((p) => p.id === added.id)).toBe(false);
    expect(list.map((p) => p.order)).toEqual(list.map((_, i) => i + 1));

    // The seeded rice cookers are all drawn.
    await expect(mockRaffleApi.prizes.remove(list[0].id)).rejects.toMatchObject({ status: 409 });
    await expect(
      mockRaffleApi.prizes.save({ eventId: EVENT, id: list[0].id, name: list[0].name, tier: "minor", quantity: 2 }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it("draws someone new from the pool, then confirms, redraws and undoes", async () => {
    const before = await mockRaffleApi.getSession(EVENT);
    const tv = before.prizes.find((p) => p.name === "55-inch Smart TV")!;
    const earlier = new Set(before.draws.map((d) => `${d.referenceNo}|${d.winnerName}`));

    const draw = await mockRaffleApi.draw({ eventId: EVENT, prizeId: tv.id });
    expect(draw.status).toBe("awaiting");
    expect(draw.poolSize).toBe(before.pool);
    expect(earlier.has(`${draw.referenceNo}|${draw.winnerName}`)).toBe(false);

    // One winner on display at a time.
    await expect(mockRaffleApi.draw({ eventId: EVENT, prizeId: tv.id })).rejects.toMatchObject({ status: 409 });

    const again = await mockRaffleApi.redraw({ drawId: draw.id, reason: "Winner not present" });
    expect(again.replacesDrawNo).toBe(draw.drawNo);
    expect(again.winnerName === draw.winnerName && again.referenceNo === draw.referenceNo).toBe(false);

    await mockRaffleApi.confirm(again.id);
    let session = await mockRaffleApi.getSession(EVENT);
    expect(session.prizes.find((p) => p.id === tv.id)).toMatchObject({ drawn: 2, confirmed: 2 });
    expect(session.pool).toBe(before.pool - 2);

    // Every TV is out now.
    await expect(mockRaffleApi.draw({ eventId: EVENT, prizeId: tv.id })).rejects.toMatchObject({ status: 409 });

    // A winner's check-in can't be undone while they hold the prize.
    if (!again.guestOf) {
      const [winner] = await mockCheckInApi.lookup({ eventId: EVENT, query: again.referenceNo });
      await expect(mockCheckInApi.undo({ registrantId: winner.registrantId })).rejects.toMatchObject({ status: 409 });
    }

    await mockRaffleApi.undo(again.id);
    session = await mockRaffleApi.getSession(EVENT);
    expect(session.prizes.find((p) => p.id === tv.id)).toMatchObject({ drawn: 1 });
    expect(session.draws.some((d) => d.id === again.id)).toBe(false);
  });

  it("leaves guests out of the pool when the rule says so", async () => {
    const withGuests = (await mockRaffleApi.getSession(EVENT)).pool;
    await mockRaffleApi.saveRules({ eventId: EVENT, requirePaymentVerified: true, guestsEligible: false });
    const alumniOnly = (await mockRaffleApi.getSession(EVENT)).pool;
    expect(alumniOnly).toBeLessThan(withGuests);
    await mockRaffleApi.saveRules({ eventId: EVENT, requirePaymentVerified: true, guestsEligible: true });
  });
});
