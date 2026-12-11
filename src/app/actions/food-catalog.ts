"use server";

import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { dbError, fail } from "@/lib/actions";
import { getCatalogFood, searchCatalog } from "@/lib/nutrition/external-foods";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n/sr";
import type { Food } from "@/lib/nutrition/types";

export async function searchFoodCatalog(input: string) {
  if (!await getViewer()) return fail(t.errors.forbidden);
  const query = z.string().trim().min(3).max(80).safeParse(input);
  if (!query.success) return fail(t.validation.minLength(3));
  try {
    return { ok: true as const, data: await searchCatalog(query.data) };
  } catch {
    return fail(t.foodLog.externalUnavailable);
  }
}

const fields = "id, name, brand, serving_size_g, kcal_100g, protein_100g, carbs_100g, fat_100g, fiber_100g, source, is_custom, is_archived";

export async function importCatalogFood(id: string) {
  if (!await getViewer()) return fail(t.errors.forbidden);
  if (!z.string().regex(/^(off:\d{8,14}|usda:\d{1,12})$/).safeParse(id).success) return fail(t.errors.notFound);
  const supabase = await createClient();
  const existing = () => supabase.from("foods").select(fields).eq("external_id", id).maybeSingle();
  const { data: existingFood } = await existing();
  if (existingFood) return existingFood.is_archived ? fail(t.errors.notFound) : { ok: true as const, data: existingFood as Food };

  let product;
  try {
    product = await getCatalogFood(id);
  } catch {
    return fail(t.foodLog.externalUnavailable);
  }
  if (!product) return fail(t.errors.notFound);
  const admin = createAdminClient();
  if (!admin) return fail(t.foodLog.externalUnavailable);
  const { sourceUrl, source, ...food } = product;
  const { data, error } = await admin.from("foods").insert({ ...food, source: `${source} · ${sourceUrl}` }).select(fields).single();
  if (error?.code === "23505") {
    const { data: imported } = await existing();
    if (imported && !imported.is_archived) return { ok: true as const, data: imported as Food };
    const { data: matches } = await supabase.from("foods").select(fields).ilike("name", food.name.replace(/[\\%_]/g, "\\$&")).limit(20);
    const match = matches?.find((candidate) => !candidate.is_archived && (candidate.brand ?? "").toLowerCase() === (food.brand ?? "").toLowerCase());
    if (match) return { ok: true as const, data: match as Food };
  }
  if (error) return dbError(error, "import catalog food");
  return { ok: true as const, data: data as Food };
}
