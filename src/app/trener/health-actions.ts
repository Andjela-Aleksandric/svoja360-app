"use server";

import { z } from "zod";
import { assertCoach } from "@/lib/auth";
import { fail, type ActionResult } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";

export interface HealthAnswer {
  answer_id: string;
  question_id: string;
  value: unknown;
}

export async function readHealthAnswersAction(submissionId: string): Promise<ActionResult<HealthAnswer[]>> {
  await assertCoach();
  if (!z.string().uuid().safeParse(submissionId).success) return fail();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("read_health_answers", { p_submission_id: submissionId });
  return error ? fail() : { ok: true, data: (data ?? []) as HealthAnswer[] };
}
