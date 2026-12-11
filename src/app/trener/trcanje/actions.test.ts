import { describe, expect, it, vi } from "vitest";
import { saveRunningProgramAction } from "./actions";
import { t } from "@/lib/i18n/sr";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock("@/lib/auth", () => ({ assertCoach: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ rpc }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const id = "541affe6-b14b-479f-b071-4064145d1df6";

function program(distance_m: number | null, duration_s: number | null) {
  const segment = {
    id, position: 0, segment_type: "interval", repeat_count: 1, distance_m, duration_s,
    pace_min_s_km: null, pace_max_s_km: null, hr_min: null, hr_max: null,
    power_min: null, power_max: null, recovery_s: null, instructions: null,
  };
  const workout = {
    id, position: 0, workout_type: "threshold_intervals", title: t.running.types.easy,
    day_of_week: null, scheduled_date: null, notes: null, segments: [segment],
  };
  return {
    id, name: "Plan", description: null, start_date: null, zones: [],
    weeks: [{ id, week_number: 1, target_km: null, notes: null, workouts: [workout] }],
  };
}

describe("saveRunningProgramAction", () => {
  it.each([[800, null], [null, 300]])("saves a single target (%s m, %s s) with the type as title", async (distance, duration) => {
    expect(await saveRunningProgramAction(program(distance, duration))).toEqual({ ok: true });
    const workout = rpc.mock.lastCall?.[1].p.weeks[0].workouts[0];
    expect(workout.title).toBe(t.running.types.threshold_intervals);
    expect(workout.segments[0]).toMatchObject({ distance_m: distance, duration_s: duration });
  });

  it("rejects a segment with neither target", async () => {
    rpc.mockClear();
    expect(await saveRunningProgramAction(program(null, null))).toMatchObject({
      ok: false, error: t.running.segmentTargetRequired,
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});
