import { describe, expect, it } from "vitest";
import type { DisplayScene } from "../models/data/spct/spct.eventday.response";
import {
  clockOffset, countdown, currentSlide, formatPairingCode, isCompletePairingCode, isFeedStale, relativeAgo, rotationLabel, stepScene,
} from "./spct.display.utils";

const SCENES: DisplayScene[] = ["attendance", "batches", "program", "announcement", "raffle", "sponsors"];
const T0 = Date.parse("2027-05-16T02:00:00Z");
const rotating = { scene: "attendance" as DisplayScene, cycle: true, hold: false, seconds: 15, changedAt: new Date(T0).toISOString() };

describe("currentSlide", () => {
  it("counts slides from changedAt while cycling", () => {
    expect(currentSlide(rotating, SCENES, T0)).toEqual({ scene: "attendance", index: 0, nextAt: T0 + 15_000 });
    expect(currentSlide(rotating, SCENES, T0 + 14_999).scene).toBe("attendance");
    expect(currentSlide(rotating, SCENES, T0 + 15_000)).toEqual({ scene: "batches", index: 1, nextAt: T0 + 30_000 });
    expect(currentSlide(rotating, SCENES, T0 + 5 * 15_000 + 1).scene).toBe("sponsors");
  });

  it("wraps around and starts from the stored scene", () => {
    expect(currentSlide(rotating, SCENES, T0 + 6 * 15_000).scene).toBe("attendance");
    expect(currentSlide({ ...rotating, scene: "raffle" }, SCENES, T0 + 2 * 15_000 + 500)).toMatchObject({ scene: "attendance", index: 0 });
  });

  it("stays on the stored scene when paused or held", () => {
    expect(currentSlide({ ...rotating, cycle: false, scene: "program" }, SCENES, T0 + 999_000)).toEqual({ scene: "program", index: 2, nextAt: null });
    expect(currentSlide({ ...rotating, hold: true, scene: "raffle" }, SCENES, T0 + 999_000)).toEqual({ scene: "raffle", index: 4, nextAt: null });
  });

  it("never counts backwards when this clock is behind the server's", () => {
    expect(currentSlide(rotating, SCENES, T0 - 40_000)).toMatchObject({ scene: "attendance", nextAt: T0 + 15_000 });
  });

  it("copes with a bad timestamp", () => {
    expect(currentSlide({ ...rotating, changedAt: "nonsense" }, SCENES, T0)).toMatchObject({ scene: "attendance", nextAt: null });
  });
});

describe("stepScene", () => {
  it("wraps both ways", () => {
    expect(stepScene(SCENES, 0, -1)).toBe("sponsors");
    expect(stepScene(SCENES, 5, 1)).toBe("attendance");
    expect(stepScene(SCENES, 2, 1)).toBe("announcement");
  });
});

describe("helpers", () => {
  it("corrects the local clock to the server's", () => {
    expect(clockOffset(new Date(T0 + 2500).toISOString(), T0)).toBe(2500);
    expect(clockOffset(undefined, T0)).toBe(0);
  });

  it("labels the rotation", () => {
    expect(rotationLabel(rotating, currentSlide(rotating, SCENES, T0 + 3_200), T0 + 3_200)).toBe("Next in 12s");
    expect(rotationLabel({ cycle: false, hold: false }, { scene: "program", index: 2, nextAt: null }, T0)).toBe("Manual");
    expect(rotationLabel({ cycle: true, hold: true }, { scene: "program", index: 2, nextAt: null }, T0)).toBe("On hold");
  });

  it("shapes a typed pairing code", () => {
    expect(formatPairingCode("abcd")).toBe("ABCD");
    expect(formatPairingCode("abcd1")).toBe("ABCD-1");
    expect(formatPairingCode(" ab-cd 12 34 99")).toBe("ABCD-1234");
    expect(isCompletePairingCode("ABCD-1234")).toBe(true);
    expect(isCompletePairingCode("ABCD-123")).toBe(false);
  });

  it("calls the feed stale after three missed refreshes", () => {
    expect(isFeedStale(T0, 10, T0 + 30_000)).toBe(false);
    expect(isFeedStale(T0, 10, T0 + 30_001)).toBe(true);
    expect(isFeedStale(0, 10, T0)).toBe(false);
  });

  it("formats times for the operator", () => {
    expect(relativeAgo(new Date(T0 - 8_000).toISOString(), T0)).toBe("8 s ago");
    expect(relativeAgo(new Date(T0 - 180_000).toISOString(), T0)).toBe("3 min ago");
    expect(relativeAgo(null, T0)).toBe("never");
    expect(countdown(9 * 60_000 + 41_000)).toBe("9:41");
    expect(countdown(-5)).toBe("0:00");
  });
});
