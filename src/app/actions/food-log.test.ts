import { beforeEach, describe, expect, it, vi } from "vitest";
import { addFoodsAction, copyDayAction, quickAddAction } from "./food-log";

const { insert, lookup, rpc } = vi.hoisted(() => ({
  insert: vi.fn().mockResolvedValue({ error: null }),
  lookup: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ assertClient: async () => ({ client: { id: "client" } }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    rpc,
    from: (table: string) => table === "foods" ? { select: () => ({ in: lookup }) } : { insert },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/utils/format", () => ({ todayISO: () => "2026-12-11" }));

const id = "b19290d5-3cfe-4bbd-9c67-a07f15e8c2a5";
const food = { id, name: "Ovsene pahuljice", kcal_100g: 380, protein_100g: 13, carbs_100g: 68, fat_100g: 6, fiber_100g: 10 };

describe("food diary", () => {
  beforeEach(() => vi.clearAllMocks());

  it("scales fiber for the portion and marks future entries as planned", async () => {
    lookup.mockResolvedValue({ data: [food] });
    expect(await addFoodsAction({ date: "2026-12-12", slot: "breakfast", items: [{ food_id: id, quantity_g: 45 }] })).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledWith([expect.objectContaining({ fiber_g: 4.5, kcal: 171, planned: true })]);
  });

  it("keeps unreported fiber distinct from zero", async () => {
    const entry = { date: "2026-12-11", slot: "lunch", name: "Ručak", kcal: 450, protein_g: null, carbs_g: null, fat_g: null };
    await quickAddAction(entry);
    await quickAddAction({ ...entry, fiber_g: 0 });
    expect(insert).toHaveBeenNthCalledWith(1, expect.objectContaining({ fiber_g: null, planned: false }));
    expect(insert).toHaveBeenNthCalledWith(2, expect.objectContaining({ fiber_g: 0, planned: false }));
  });

  it("reports an occupied destination without duplicating meals", async () => {
    rpc.mockResolvedValue({ data: -1 });
    expect(await copyDayAction("2026-12-11", "2026-12-12")).toMatchObject({ ok: false });
    expect(rpc).toHaveBeenCalledWith("copy_client_food_day", { source_day: "2026-12-11", target_day: "2026-12-12", today: "2026-12-11" });
    expect(insert).not.toHaveBeenCalled();
  });
});
