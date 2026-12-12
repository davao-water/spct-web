import { describe, expect, it } from "vitest";
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import type { IRegistrantSaveRequest } from "../../models/data/registrant/registrant.request";
import { mockApi } from "./mock.db";
import { mockRegistrantsApi as api } from "./mock.registrants";

const walkIn = (overrides: Partial<IRegistrantSaveRequest> = {}): IRegistrantSaveRequest => ({
  eventId: "1",
  firstName: "Teresita",
  lastName: "Walk-In",
  email: "teresita.walkin@example.com",
  mobile: "+63 917 000 1234",
  batch: 1999,
  typeId: "guest",
  showOnBatch: false,
  guests: [{ fullName: "Ramon Walk-In", relationship: "spouse_partner", meal: "regular" }],
  ...overrides,
});

// The staff screens share the dashboard's registrants: what they change is
// what the dashboard, the payment queue and the public site see.
describe("mock registrants", () => {
  it("adds a walk-in with guests, prices it, and finds it by mobile", async () => {
    const added = await api.registrants.save(walkIn());
    expect(added.totalAmount).toBe(1500 + 800);
    expect(added.registrationStatus).toBe("pending");
    expect(added.guests).toHaveLength(1);
    expect(added.activity.map((a) => a.action)).toContain("created");

    const rows = await api.registrants.getRows({ eventId: "1", search: "0001234", page: 1, pageSize: 10 });
    expect(rows.items.map((r) => r.id)).toContain(added.id);

    const edited = await api.registrants.save(walkIn({ id: added.id, firstName: "Tess", batch: 2000 }));
    expect(edited.fullName).toBe("Tess Walk-In");
    expect(edited.batch).toBe(2000);
    expect(edited.guests).toHaveLength(1);
  });

  it("keeps guests within the type and reprices as they change", async () => {
    const r = await api.registrants.save(walkIn({ email: "two.guests@example.com", guests: [] }));
    await api.guests.save({ registrantId: r.id, fullName: "A Guest", relationship: "child", meal: "vegetarian", raffleEligible: true });
    const second = await api.guests.save({ registrantId: r.id, fullName: "B Guest", relationship: "friend", meal: "regular", raffleEligible: true });
    await expect(
      api.guests.save({ registrantId: r.id, fullName: "C Guest", relationship: "friend", meal: "regular", raffleEligible: true }),
    ).rejects.toMatchObject({ status: 400 });

    await api.guests.remove(second.id);
    const after = await api.registrants.get(r.id);
    expect(after.guests.map((g) => g.fullName)).toEqual(["A Guest"]);
    expect(after.totalAmount).toBe(1500 + 800);
  });

  it("records a cash payment, then refunds it", async () => {
    const r = await api.registrants.save(walkIn({ email: "cash.payer@example.com", guests: [] }));
    expect(r.paymentStatus).toBe("cash_pending");

    const paid = await api.payments.record({ registrantId: r.id, method: PaymentMethodEnum.Cash, amount: 1500 });
    expect(paid.paymentStatus).toBe("verified");
    expect(paid.registrationStatus).toBe("confirmed");
    expect(paid.amountPaid).toBe(1500);

    const refunding = await api.payments.refund({ paymentId: paid.payments[0].id, completed: false });
    expect(refunding.paymentStatus).toBe("refund_pending");
    const refunded = await api.payments.refund({ paymentId: paid.payments[0].id, completed: true });
    expect(refunded.payments[0].status).toBe("refunded");
    await expect(api.payments.refund({ paymentId: paid.payments[0].id, completed: false })).rejects.toMatchObject({
      status: 409,
    });
  });

  it("waives a fee only with a reason", async () => {
    const r = await api.registrants.save(walkIn({ email: "waived@example.com", guests: [] }));
    await expect(api.payments.waive({ registrantId: r.id, reason: " " })).rejects.toMatchObject({ status: 400 });
    const waived = await api.payments.waive({ registrantId: r.id, reason: "Batch officer" });
    expect(waived.paymentStatus).toBe("waived");
    expect(waived.registrationStatus).toBe("confirmed");
  });

  it("takes a cancelled registration out of the dashboard's counts until it is reinstated", async () => {
    const before = await mockApi.registrants.getAll({ eventId: "1", page: 1, pageSize: 8 });
    const r = await api.registrants.save(walkIn({ email: "cancel.me@example.com", guests: [] }));
    await api.registrants.setStatus({ id: r.id, status: "cancelled", reason: "Can't make it" });

    const during = await mockApi.registrants.getAll({ eventId: "1", page: 1, pageSize: 8 });
    expect(during.counts.all).toBe(before.counts.all);
    const cancelled = await api.registrants.getRows({ eventId: "1", registration: "cancelled", page: 1, pageSize: 50 });
    expect(cancelled.items.map((row) => row.id)).toContain(r.id);
    await expect(
      api.payments.record({ registrantId: r.id, method: PaymentMethodEnum.Cash, amount: 1500 }),
    ).rejects.toMatchObject({ status: 409 });

    const back = await api.registrants.setStatus({ id: r.id, status: "pending" });
    expect(back.registrationStatus).toBe("pending");
    expect(back.activity.map((a) => a.action)).toEqual(expect.arrayContaining(["cancelled", "reinstated"]));
  });

  it("shows a reviewed proof in the registrant's payment history", async () => {
    const queue = await mockApi.payments.getQueue({ eventId: "1" });
    const proof = queue.items[0];
    await mockApi.payments.review({ proofId: proof.id, decision: "approve" });
    const r = await api.registrants.get(proof.registrantId);
    expect(r.payments.find((p) => p.id === proof.id)?.status).toBe("verified");
    expect(r.activity.some((a) => a.action === "verified_payment")).toBe(true);
  });

  it("adds a note and deletes a registrant", async () => {
    const r = await api.registrants.save(walkIn({ email: "delete.me@example.com", guests: [] }));
    const noted = await api.registrants.addNote({ registrantId: r.id, note: "Paid at the gate next week" });
    expect(noted.activity[0]).toMatchObject({ action: "note", details: "Paid at the gate next week" });

    await api.registrants.remove(r.id);
    await expect(api.registrants.get(r.id)).rejects.toMatchObject({ status: 404 });
  });

  it("counts guests and batches from the same registrants", async () => {
    const guests = await api.guests.getRows({ eventId: "1", page: 1, pageSize: 10 });
    const batches = await api.registrants.getBatchStats({ eventId: "1" });
    expect(batches.items.reduce((sum, b) => sum + b.guests, 0)).toBe(guests.summary.guests);
    expect(batches.items[0].registered).toBeGreaterThanOrEqual(batches.items[1].registered);
  });
});
