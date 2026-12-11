"use server";

import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbError, fail } from "@/lib/actions";
import { t } from "@/lib/i18n/sr";

const schema = z.array(z.object({ id: z.string().regex(/^[a-z-]{1,40}$/), hidden: z.boolean() })).max(24)
  .refine((items) => new Set(items.map((item) => item.id)).size === items.length);

export async function saveDashboardLayout(input: unknown) {
  const viewer = await getViewer();
  if (!viewer) return fail(t.errors.forbidden);
  const layout = schema.safeParse(input);
  if (!layout.success) return fail(t.errors.saveFailed);
  const supabase = await createClient();
  const { error } = await supabase.from("dashboard_preferences").upsert({ user_id: viewer.userId, layout: layout.data });
  return error ? dbError(error, "save dashboard layout") : { ok: true as const };
}
