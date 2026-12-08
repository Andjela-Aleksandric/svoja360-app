import { describe, expect, it } from "vitest";
import { pickCurrent, planPhase, supersededIds, type PlanRow } from "./current";

const row = (id: string, start: string | null, status = "active", updated_at = "2026-12-01T10:00:00Z"): PlanRow => ({ id, client_id: "c", status, start_date: start, updated_at });

describe("current plan", () => {
  const old = row("old", "2026-11-02");
  const next = row("next", "2026-12-14");
  it("keeps the running plan until the new one starts", () => {
    expect(pickCurrent([old, next], "2026-12-13")?.id).toBe("old");
    expect(pickCurrent([old, next], "2026-12-14")?.id).toBe("next");
  });
  it("shows nothing before the first plan starts", () => {
    expect(pickCurrent([next], "2026-12-08")).toBeNull();
  });
  it("treats a plan without a date as started long ago", () => {
    expect(pickCurrent([row("nodate", null), old], "2026-12-08")?.id).toBe("old");
    expect(pickCurrent([row("nodate", null)], "2026-12-08")?.id).toBe("nodate");
  });
  it("ignores drafts and finished plans", () => {
    expect(pickCurrent([row("d", "2026-12-01", "draft"), row("x", "2026-12-02", "completed"), old], "2026-12-08")?.id).toBe("old");
  });
  it("prefers the latest edit when two start the same day", () => {
    expect(pickCurrent([row("a", "2026-12-07", "active", "2026-12-01T09:00:00Z"), row("b", "2026-12-07", "active", "2026-12-02T09:00:00Z")], "2026-12-08")?.id).toBe("b");
  });
  it("finds replaced plans and phases", () => {
    expect(supersededIds([old, next], "2026-12-13")).toEqual([]);
    expect(supersededIds([old, next], "2026-12-14")).toEqual(["old"]);
    expect(planPhase(next, [old, next], "2026-12-10")).toBe("scheduled");
    expect(planPhase(old, [old, next], "2026-12-10")).toBe("active");
    expect(planPhase(old, [old, next], "2026-12-15")).toBe("completed");
    expect(planPhase(row("d", null, "draft"), [], "2026-12-15")).toBe("draft");
  });
});
