import { describe, expect, it } from "vitest";
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import type { IRegistrationSubmitRequest } from "../../models/data/public/registration.request";
import { mockPublicApi } from "./mock.public";
import { mockSettingsApi } from "./mock.settings";

// System Settings and the public site share one store: what staff change is
// what registrants see.
describe("mock System Settings", () => {
  it("shows saved event details on the public site and the homepage hero", async () => {
    const settings = await mockSettingsApi.event.get("1");
    await mockSettingsApi.event.save({
      ...settings,
      theme: "Balik Toril",
      slogan: "Usa ka pamilya",
      contactEmail: "office@example.org",
      startTime: "15:00",
    });
    const site = await mockPublicApi.getSite();
    expect(site).toMatchObject({ theme: "Balik Toril", motto: "Usa ka pamilya", contactEmail: "office@example.org" });
    expect(site.startsAt).toBe("2027-05-16T15:00:00+08:00");
  });

  it("offers a new registration type and hides a turned-off payment method", async () => {
    const type = await mockSettingsApi.registration.saveType({
      eventId: "1",
      name: "Alumni + Barkada",
      fee: 1500,
      maxGuests: 3,
      guestFee: 700,
      isAvailable: true,
    });
    const { methods } = await mockSettingsApi.registration.get("1");
    const maya = methods.find((m) => m.method === PaymentMethodEnum.Maya)!;
    await mockSettingsApi.registration.saveMethod({ ...maya, eventId: "1", isActive: false });

    const site = await mockPublicApi.getSite();
    expect(site.types.find((t) => t.id === type.id)).toMatchObject({ sub: "Up to 3 guests · ₱700 each", available: true });
    expect(site.payTo.some((p) => p.method === PaymentMethodEnum.Maya)).toBe(false);

    await expect(
      mockSettingsApi.registration.saveMethod({ ...maya, eventId: "1", id: undefined }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("refuses new registrations once registration is closed", async () => {
    const settings = await mockSettingsApi.registration.get("1");
    const window = { ...settings, types: undefined, methods: undefined };
    await mockSettingsApi.registration.save({ ...window, status: "closed" });
    await expect(mockPublicApi.submit({ type: "solo" } as IRegistrationSubmitRequest)).rejects.toMatchObject({
      status: 400,
      message: "Registration is closed.",
    });
    await mockSettingsApi.registration.save({ ...window, status: "open" });
  });

  it("never locks everyone out of System Settings", async () => {
    const team = await mockSettingsApi.team.getAll();
    const me = team.find((m) => m.isYou)!;
    await expect(mockSettingsApi.team.remove(me.id)).rejects.toMatchObject({ status: 409 });
    await expect(mockSettingsApi.team.setStatus({ id: me.id, enabled: false })).rejects.toMatchObject({ status: 409 });

    const roles = await mockSettingsApi.roles.getAll();
    const admin = roles.find((r) => r.id === me.roleId)!;
    await expect(
      mockSettingsApi.roles.save({ ...admin, permissions: { ...admin.permissions, system: "view" } }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(mockSettingsApi.roles.remove(admin.id)).rejects.toMatchObject({ status: 409 });
  });

  it("invites by email once, and deletes only a role nobody holds", async () => {
    const roles = await mockSettingsApi.roles.getAll();
    const usher = await mockSettingsApi.roles.save({
      name: "Usher",
      permissions: { ...roles[0].permissions, system: "none" },
    });
    const invited = await mockSettingsApi.team.save({ fullName: "B. Santos", email: "BSantos@example.org", roleId: usher.id });
    expect(invited).toMatchObject({ status: "invited", email: "bsantos@example.org", roleName: "Usher" });
    await expect(
      mockSettingsApi.team.save({ fullName: "B. Santos", email: "bsantos@example.org", roleId: usher.id }),
    ).rejects.toMatchObject({ status: 409 });

    await expect(mockSettingsApi.roles.remove(usher.id)).rejects.toMatchObject({ status: 409 });
    await mockSettingsApi.team.remove(invited.id);
    await mockSettingsApi.roles.remove(usher.id);

    const log = await mockSettingsApi.audit.getAll({ eventId: "1", page: 1, pageSize: 50, recordType: "roles" });
    expect(log.items.map((row) => row.action)).toEqual(["deleted", "created"]);
  });

  it("makes a new event current, which the public site then shows", async () => {
    const created = await mockSettingsApi.events.create({ name: "2029 Grand Alumni Homecoming", date: "2029-05-20" });
    expect(created.status).toBe("upcoming");
    await mockSettingsApi.events.setCurrent(created.id);

    const events = await mockSettingsApi.events.getAll();
    expect(events.filter((e) => e.status === "live").map((e) => e.id)).toEqual([created.id]);
    const site = await mockPublicApi.getSite();
    expect(site).toMatchObject({ eventId: created.id, title: "2029 Grand Alumni Homecoming" });
    // Fees and payment details carry over from the event it was made from.
    expect(site.types.length).toBeGreaterThan(0);

    await mockSettingsApi.events.setCurrent("1");
  });
});
