import { describe, expect, it } from "vitest";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import { mockCheckInApi } from "./mock.checkin";
import { registrants } from "./mock.db";

const EVENT = "1";

describe("mock check-in", () => {
  it("checks a verified alumnus and a guest in by code, then undoes it", async () => {
    const r = registrants.find((x) => x.status === RegistrantStatusEnum.Verified && x.type !== "Alumni Only")!;
    const before = await mockCheckInApi.getMonitor(EVENT);

    const [found] = await mockCheckInApi.lookup({ eventId: EVENT, query: r.referenceNo });
    expect(found.registrantId).toBe(String(r.id));
    expect(found.checkedInAt).toBeUndefined();

    const after = await mockCheckInApi.checkIn({
      eventId: EVENT,
      registrantId: found.registrantId,
      guestIds: [found.guests[0].id],
      byCode: true,
    });
    expect(after.checkedInAt).toBeDefined();
    expect(after.guests[0].checkedInAt).toBeDefined();
    expect(after.guests[1].checkedInAt).toBeUndefined();
    expect(r.status).toBe(RegistrantStatusEnum.CheckedIn);

    const monitor = await mockCheckInApi.getMonitor(EVENT);
    expect(monitor.alumni.checkedIn).toBe(before.alumni.checkedIn + 1);
    expect(monitor.guests.checkedIn).toBe(before.guests.checkedIn + 1);
    expect(monitor.latest[0].registrantId).toBe(String(r.id));

    await mockCheckInApi.undo({ registrantId: String(r.id) });
    expect(r.status).toBe(RegistrantStatusEnum.Verified);
    const undone = await mockCheckInApi.getAttendee({ eventId: EVENT, registrantId: String(r.id) });
    expect(undone.checkedInAt).toBeUndefined();
    expect(undone.guests.every((g) => !g.checkedInAt)).toBe(true);
  });

  it("needs a reason to let in someone whose payment isn't verified", async () => {
    const r = registrants.find((x) => x.status === RegistrantStatusEnum.PendingVerification)!;
    const request = { eventId: EVENT, registrantId: String(r.id), guestIds: [], byCode: false };
    await expect(mockCheckInApi.checkIn(request)).rejects.toMatchObject({ status: 422 });

    await mockCheckInApi.checkIn({ ...request, reason: "Paying the balance at the door" });
    const monitor = await mockCheckInApi.getMonitor(EVENT);
    expect(monitor.exceptions[0]).toMatchObject({ name: r.fullName, method: "override", reason: "Paying the balance at the door" });

    await mockCheckInApi.undo({ registrantId: String(r.id) });
    expect(r.status).toBe(RegistrantStatusEnum.PendingVerification);
  });

  it("refuses check-ins while the gates are closed", async () => {
    const r = registrants.find((x) => x.status === RegistrantStatusEnum.Verified)!;
    await mockCheckInApi.setGates({ eventId: EVENT, open: false });
    await expect(
      mockCheckInApi.checkIn({ eventId: EVENT, registrantId: String(r.id), guestIds: [], byCode: false }),
    ).rejects.toMatchObject({ status: 409 });
    expect((await mockCheckInApi.getMonitor(EVENT)).gatesOpen).toBe(false);
    await mockCheckInApi.setGates({ eventId: EVENT, open: true });
  });

  it("filters the attendance list", async () => {
    const list = await mockCheckInApi.getAttendance({ eventId: EVENT, status: "checked_in", gate: "Gate B", page: 1, pageSize: 10 });
    expect(list.items.length).toBe(10);
    expect(list.items.every((row) => row.gate === "Gate B" && row.checkedInAt)).toBe(true);
    const waiting = await mockCheckInApi.getAttendance({ eventId: EVENT, status: "not_checked_in", page: 1, pageSize: 5 });
    expect(waiting.items.every((row) => !row.checkedInAt)).toBe(true);
    expect(list.total + waiting.total).toBeLessThanOrEqual(list.alumni.expected);
  });
});
