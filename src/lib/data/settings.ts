import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { checkinWindow, DEFAULT_SCHEDULE, type CheckinSchedule, type CheckinTime, type CheckinWindow } from "@/lib/utils/periods";

const pick = (v: Partial<CheckinTime> | undefined, fallback: CheckinTime): CheckinTime => {
  const weekday = Number(v?.weekday);
  const hour = Number(v?.hour);
  return {
    weekday: weekday >= 1 && weekday <= 7 ? weekday : fallback.weekday,
    hour: hour >= 0 && hour <= 23 ? hour : fallback.hour,
  };
};

/** When the weekly check-in opens and when it is due (Belgrade time). */
export const getCheckinSchedule = cache(async (): Promise<CheckinSchedule> => {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("key, value").in("key", ["checkin_opens", "checkin_deadline"]);
  const by = new Map((data ?? []).map((r) => [r.key as string, r.value as Partial<CheckinTime>]));
  return { opens: pick(by.get("checkin_opens"), DEFAULT_SCHEDULE.opens), deadline: pick(by.get("checkin_deadline"), DEFAULT_SCHEDULE.deadline) };
});

/** The check-in open right now. */
export async function getCheckinWindow(now: Date = new Date()): Promise<CheckinWindow> {
  return checkinWindow(await getCheckinSchedule(), now);
}

export const getHighStressThreshold = cache(async (): Promise<number> => {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("value").eq("key", "health_signals").maybeSingle();
  const threshold = data?.value?.high_stress;
  return typeof threshold === "number" && Number.isInteger(threshold) && threshold >= 1 && threshold <= 10 ? threshold : 8;
});
