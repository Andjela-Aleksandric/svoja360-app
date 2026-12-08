import { describe, expect, it } from "vitest";
import { addDays, ageFromBirthDate, formatDate, formatNumber, isoWeekday, parseDecimal, todayISO } from "./format";
import { normalizePhone, whatsappLink, formatPhone } from "./phone";
import { previousWeek, weekStart, isPastDeadline, lastPeriods, checkinWindow, belgradeStamp, DEFAULT_SCHEDULE } from "./periods";
import { estimateOneRepMax, totalVolume, bestE1RM, progressValue } from "./training";
import { formatPace, parsePace, paceSecondsPerKm, formatDuration, parseDuration, estimateWorkoutDistanceM, haversineM } from "./running";
import { macrosFor, sumMacros, kcalFromMacros } from "./nutrition";

describe("format", () => {
  it("formats Serbian dates", () => {
    expect(formatDate("2026-11-09")).toBe("9.11.2026.");
  });
  it("formats numbers with decimal comma", () => {
    expect(formatNumber(68.4)).toBe("68,4");
    expect(formatNumber(12345.67, 1)).toBe("12.345,7");
    expect(formatNumber(70, 1)).toBe("70");
    expect(formatNumber(-1.25, 2)).toBe("-1,25");
  });
  it("parses decimals typed either way", () => {
    expect(parseDecimal("68,4")).toBe(68.4);
    expect(parseDecimal(" 68.4 ")).toBe(68.4);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
  });
  it("weekday and day arithmetic", () => {
    expect(isoWeekday("2026-11-16")).toBe(1);
    expect(isoWeekday("2026-11-15")).toBe(7);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("age", () => {
    expect(ageFromBirthDate("1980-11-18", "2026-11-17")).toBe(45);
    expect(ageFromBirthDate("1980-11-17", "2026-11-17")).toBe(46);
  });
  it("today in Belgrade crosses midnight correctly", () => {
    expect(todayISO(new Date("2026-11-16T23:30:00Z"))).toBe("2026-11-17");
  });
});

describe("phone", () => {
  it("normalises Serbian numbers", () => {
    expect(normalizePhone("064 123 4567")).toBe("+381641234567");
    expect(normalizePhone("+381 64 123-4567")).toBe("+381641234567");
    expect(normalizePhone("00381641234567")).toBe("+381641234567");
    expect(normalizePhone("+381 (0)64 1234567")).toBe("+381641234567");
    expect(normalizePhone("+43 660 1234567")).toBe("+436601234567");
    expect(normalizePhone("12")).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });
  it("builds wa.me links", () => {
    expect(whatsappLink("+381641234567")).toBe("https://wa.me/381641234567");
    expect(whatsappLink("+381641234567", "Zdravo")).toBe("https://wa.me/381641234567?text=Zdravo");
    expect(whatsappLink(null)).toBeNull();
    expect(formatPhone("+381641234567")).toBe("+381 64 123 4567");
  });
});

describe("periods", () => {
  it("previous week is Monday–Sunday", () => {
    expect(previousWeek("2026-11-17")).toEqual({ start: "2026-11-09", end: "2026-11-15" });
    expect(previousWeek("2026-11-16")).toEqual({ start: "2026-11-09", end: "2026-11-15" });
    expect(previousWeek("2026-11-22")).toEqual({ start: "2026-11-09", end: "2026-11-15" });
    expect(weekStart("2026-11-22")).toBe("2026-11-16");
  });
  it("deadline", () => {
    const p = { start: "2026-11-09", end: "2026-11-15" };
    // 2026-11-16 is a Monday in winter time (UTC+1).
    expect(isPastDeadline(p, { weekday: 1, hour: 12 }, new Date("2026-11-16T10:59:00Z"))).toBe(false);
    expect(isPastDeadline(p, { weekday: 1, hour: 12 }, new Date("2026-11-16T11:00:00Z"))).toBe(true);
    expect(isPastDeadline(p, { weekday: 2, hour: 12 }, new Date("2026-11-16T22:00:00Z"))).toBe(false);
  });
  it("lists periods newest first", () => {
    const l = lastPeriods(3, { start: "2026-11-09", end: "2026-11-15" });
    expect(l.map((p) => p.start)).toEqual(["2026-11-09", "2026-11-02", "2026-10-26"]);
  });
});

describe("check-in window (Belgrade time)", () => {
  const at = (iso: string) => checkinWindow(DEFAULT_SCHEDULE, new Date(iso));
  // Week of 30.11. to 6.12.2026, winter time, UTC+1.
  it("opens on Sunday at 18.00", () => {
    const before = at("2026-12-06T16:59:00Z"); // Sunday 17.59
    expect(before.period).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(before.overdue).toBe(true);
    expect(before.nextOpensAt).toEqual({ date: "2026-12-06", hour: 18 });
    const open = at("2026-12-06T17:00:00Z"); // Sunday 18.00
    expect(open.period).toEqual({ start: "2026-11-30", end: "2026-12-06" });
    expect(open.opensAt).toEqual({ date: "2026-12-06", hour: 18 });
    expect(open.deadline).toEqual({ date: "2026-12-07", hour: 12 });
    expect(open.overdue).toBe(false);
  });
  it("is due on Monday at 12.00", () => {
    const justBefore = at("2026-12-07T10:59:00Z"); // Monday 11.59
    expect(justBefore.period.start).toBe("2026-11-30");
    expect(justBefore.overdue).toBe(false);
    const due = at("2026-12-07T11:00:00Z"); // Monday 12.00
    expect(due.period.start).toBe("2026-11-30");
    expect(due.overdue).toBe(true);
  });
  it("stays on the same week, late, until the next Sunday 18.00", () => {
    const thursday = at("2026-12-10T09:00:00Z");
    expect(thursday.period.start).toBe("2026-11-30");
    expect(thursday.overdue).toBe(true);
  });
  it("handles the switch to summer time (28.3.2027, UTC+1 to UTC+2)", () => {
    expect(belgradeStamp(new Date("2027-03-28T00:59:00Z"))).toBe("2027-03-28T01:59");
    expect(belgradeStamp(new Date("2027-03-28T01:00:00Z"))).toBe("2027-03-28T03:00");
    expect(at("2027-03-28T15:59:00Z").period.start).toBe("2027-03-15"); // Sunday 17.59 CEST
    expect(at("2027-03-28T16:00:00Z").period.start).toBe("2027-03-22"); // Sunday 18.00 CEST
    expect(at("2027-03-29T09:59:00Z").overdue).toBe(false); // Monday 11.59 CEST
    expect(at("2027-03-29T10:00:00Z").overdue).toBe(true); // Monday 12.00 CEST
  });
  it("handles the switch to winter time (25.10.2026, UTC+2 to UTC+1)", () => {
    expect(belgradeStamp(new Date("2026-10-25T00:30:00Z"))).toBe("2026-10-25T02:30");
    expect(belgradeStamp(new Date("2026-10-25T01:30:00Z"))).toBe("2026-10-25T02:30");
    expect(at("2026-10-25T16:59:00Z").period.start).toBe("2026-10-12"); // Sunday 17.59 CET
    expect(at("2026-10-25T17:00:00Z").period.start).toBe("2026-10-19"); // Sunday 18.00 CET
    expect(at("2026-10-26T10:59:00Z").overdue).toBe(false); // Monday 11.59 CET
    expect(at("2026-10-26T11:00:00Z").overdue).toBe(true); // Monday 12.00 CET
  });
  it("crosses the new year", () => {
    const w = at("2027-01-03T17:00:00Z"); // Sunday 3.1.2027 at 18.00
    expect(w.period).toEqual({ start: "2026-12-28", end: "2027-01-03" });
    expect(w.deadline).toEqual({ date: "2027-01-04", hour: 12 });
  });
});

describe("training", () => {
  it("estimates 1RM with Epley", () => {
    expect(estimateOneRepMax(60, 5)).toBe(70);
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(50, 15)).toBeNull();
    expect(estimateOneRepMax(0, 5)).toBeNull();
  });
  it("volume excludes warm-ups and incomplete sets", () => {
    const sets = [
      { weight_kg: 40, reps: 10, set_type: "warmup" as const, is_completed: true },
      { weight_kg: 60, reps: 8, set_type: "working" as const, is_completed: true },
      { weight_kg: 60, reps: 8, set_type: "working" as const, is_completed: false },
      { weight_kg: 40, reps: 12, set_type: "dropset" as const, is_completed: true },
    ];
    expect(totalVolume(sets)).toBe(960);
    expect(bestE1RM(sets)).toBe(76);
  });
  it("linear progression", () => {
    expect(progressValue(50, 2.5, 1)).toBe(50);
    expect(progressValue(50, 2.5, 4)).toBe(57.5);
    expect(progressValue(null, 2.5, 4)).toBeNull();
  });
});

describe("running", () => {
  it("pace helpers", () => {
    expect(paceSecondsPerKm(10000, 3300)).toBe(330);
    expect(formatPace(330)).toBe("5:30");
    expect(formatPace(359.6)).toBe("6:00");
    expect(parsePace("5:30")).toBe(330);
    expect(parsePace("5.05")).toBe(305);
    expect(parsePace("5:75")).toBeNull();
    expect(formatDuration(3725)).toBe("1:02:05");
    expect(parseDuration("45")).toBe(2700);
    expect(parseDuration("1:02:05")).toBe(3725);
  });
  it("estimates structured workout distance", () => {
    const segs = [
      { repeat_count: 1, duration_s: 900, distance_m: null, pace_min_s_km: 360, pace_max_s_km: 360, recovery_s: null },
      { repeat_count: 5, duration_s: null, distance_m: 1000, pace_min_s_km: 270, pace_max_s_km: 270, recovery_s: 120 },
    ];
    expect(estimateWorkoutDistanceM(segs)).toBe(7500);
  });
  it("haversine", () => {
    // Roughly 1 degree of latitude ~ 111.2 km
    expect(Math.round(haversineM(44, 20, 45, 20) / 100) / 10).toBe(111.2);
  });
});

describe("nutrition", () => {
  it("calculates macros by grams", () => {
    const oats = { kcal_100g: 379, protein_100g: 13.2, carbs_100g: 67.7, fat_100g: 6.5, fiber_100g: 10.1 };
    const m = macrosFor(oats, 50);
    expect(m.kcal).toBeCloseTo(189.5);
    expect(m.protein).toBeCloseTo(6.6);
    const total = sumMacros([m, m]);
    expect(total.kcal).toBeCloseTo(379);
    expect(kcalFromMacros(100, 200, 60)).toBe(1740);
  });
});
