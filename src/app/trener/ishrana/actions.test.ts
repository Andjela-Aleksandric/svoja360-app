import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveNutritionPlanAction } from "./actions";
import { t } from "@/lib/i18n/sr";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock("@/lib/auth", () => ({ assertCoach: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ rpc }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const id = "541affe6-b14b-479f-b071-4064145d1df6";
const plan = {
  id, name: "Plan", kcal_target: 2000, protein_g: 120, carbs_g: 180, fat_g: 60,
  notes: null, start_date: null, days: [],
};

describe("saveNutritionPlanAction", () => {
  beforeEach(() => rpc.mockClear());

  it("saves a derived calorie target without menu days", async () => {
    expect(await saveNutritionPlanAction(plan)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("save_nutrition_plan", { p: { ...plan, kcal_target: 1740 } });
  });

  it("preserves a replacement linked to an existing menu item", async () => {
    const alternativeId = "d7f60cca-e9d2-45da-b91a-e01d3abdaa13";
    const item = { id, food_id: id, quantity_g: 150, alternative_to: null, position: 0, notes: null };
    const replacement = { ...item, id: alternativeId, food_id: alternativeId, alternative_to: id, position: 1 };
    const meal = { id, name: "Ručak", meal_time: null, instructions: null, position: 0, items: [item, replacement] };
    const days = [{ id, name: "Dan 1", position: 0, notes: null, meals: [meal] }];

    expect(await saveNutritionPlanAction({ ...plan, days })).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("save_nutrition_plan", { p: { ...plan, days, kcal_target: 1740 } });
  });

  it("reports calorie totals outside the supported range before writing", async () => {
    expect(await saveNutritionPlanAction({ ...plan, fat_g: 0, carbs_g: 0 })).toMatchObject({
      ok: false, error: t.nutrition.kcalRange,
    });
    expect(rpc).not.toHaveBeenCalled();
  });
});
