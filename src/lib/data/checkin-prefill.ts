import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Answers, Template } from "@/lib/questionnaire/logic";
import { byCode } from "@/lib/questionnaire/logic";
import type { ReportingPeriod } from "@/lib/utils/periods";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { t } from "@/lib/i18n/sr";
import { getClientWeek } from "./client-home";

/**
 * What the diary already knows about the reported week: answers to suggest and short notes to show
 * next to the questions. Nothing here is saved until the client moves on from the step.
 */
export async function checkinPrefill(clientId: string, period: ReportingPeriod, template: Template): Promise<{ answers: Answers; hints: Record<string, string> }> {
  const codes = byCode(template);
  const supabase = await createClient();
  const [week, weights, lastMeasure] = await Promise.all([
    getClientWeek(clientId, { snapshot: false, historyWeeks: 2 }),
    // Only the client's own weigh-ins, not numbers that came from an earlier check-in.
    supabase.from("body_measurements").select("weight_kg").eq("client_id", clientId).neq("source", "checkin")
      .not("weight_kg", "is", null).gte("measured_on", period.start).lte("measured_on", period.end),
    supabase.from("body_measurements").select("measured_on, waist_cm, hips_cm, chest_cm, thigh_cm, arm_cm").eq("client_id", clientId)
      .lt("measured_on", period.start).or("waist_cm.not.is.null,hips_cm.not.is.null,chest_cm.not.is.null,thigh_cm.not.is.null,arm_cm.not.is.null")
      .order("measured_on", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const row = week.history.find((h) => h.start === period.start);
  const answers: Answers = {};
  const hints: Record<string, string> = {};
  const set = (code: string, value: unknown, hint?: string) => {
    const q = codes.get(code);
    if (!q) return;
    if (value !== undefined) answers[q.id] = value;
    if (hint) hints[q.id] = hint;
  };

  if (row) {
    if (row.strengthPlanned > 0 || row.strengthDone > 0) {
      set("strength_sessions", { planned: row.strengthPlanned || row.strengthDone, done: row.strengthDone }, t.checkins.prefill.sessions(row.strengthDone, row.strengthPlanned));
    }
    if (row.runsPlanned > 0 || row.runsDone > 0) {
      set("cardio_sessions", { planned: row.runsPlanned || row.runsDone, done: row.runsDone }, t.checkins.prefill.sessions(row.runsDone, row.runsPlanned));
    }
    if (row.km > 0) set("running_km", row.km, t.checkins.prefill.km(formatNumber(row.km, 1), row.minutes));
    if (row.foodLogged > 0) set("nutrition_adherence", undefined, t.checkins.prefill.food(row.foodLogged, row.foodOnTarget));
  }

  const ws = (weights.data ?? []).map((w) => Number(w.weight_kg)).filter(Number.isFinite);
  if (ws.length) {
    const avg = Math.round((ws.reduce((a, b) => a + b, 0) / ws.length) * 10) / 10;
    set("avg_weight", avg, t.checkins.prefill.weight(ws.length));
  }

  const m = lastMeasure.data as Record<string, number | string | null> | null;
  if (m) {
    const parts = (["waist_cm", "hips_cm", "chest_cm", "thigh_cm", "arm_cm"] as const)
      .filter((f) => m[f] != null)
      .map((f) => `${((t.questionnaire.measurements as Record<string, string>)[f] ?? f).toLowerCase()} ${formatNumber(Number(m[f]), 1)}`);
    set("measurements", undefined, t.checkins.prefill.lastMeasurements(formatDate(m.measured_on as string), parts.join(" · ")));
  }
  return { answers, hints };
}
