import "server-only";
import { z } from "zod";

const value = (max: number) => z.number().min(0).max(max);
const nutrients = z.object({
  kcal_100g: value(900), protein_100g: value(100), carbs_100g: value(100), fat_100g: value(100),
  fiber_100g: value(100).nullable(),
});

export type CatalogFood = z.infer<typeof nutrients> & {
  external_id: string; name: string; brand: string | null; source: string; sourceUrl: string;
};

const offSource = "Open Food Facts";
const usdaSource = "USDA FoodData Central";
const offFields = "code,product_name_sr,product_name,brands,nutriments";
const headers = { "User-Agent": "SVOJA360/1.0 (https://nafitness.rs)" };

function makeFood(id: string, name: unknown, brand: unknown, source: string, sourceUrl: string, values: unknown): CatalogFood | null {
  const parsed = nutrients.safeParse(values);
  if (!parsed.success || typeof name !== "string" || !name.trim()) return null;
  return { ...parsed.data, external_id: id, name: name.trim().slice(0, 120), brand: typeof brand === "string" ? brand.trim().slice(0, 80) || null : null, source, sourceUrl };
}

const offProduct = z.object({
  code: z.string().regex(/^\d{8,14}$/), product_name_sr: z.string().optional(), product_name: z.string().optional(),
  brands: z.string().optional(), nutriments: z.record(z.unknown()),
});
function parseOff(input: unknown): CatalogFood | null {
  const parsed = offProduct.safeParse(input);
  if (!parsed.success) return null;
  const p = parsed.data;
  const n = p.nutriments;
  return makeFood(`off:${p.code}`, p.product_name_sr || p.product_name, p.brands, offSource, `https://world.openfoodfacts.org/product/${p.code}`, {
    kcal_100g: n["energy-kcal_100g"], protein_100g: n.proteins_100g, carbs_100g: n.carbohydrates_100g,
    fat_100g: n.fat_100g, fiber_100g: n.fiber_100g ?? null,
  });
}

const usdaProduct = z.object({
  fdcId: z.number().int().positive(), description: z.string(),
  foodNutrients: z.array(z.object({
    nutrientId: z.number().optional(), value: z.number().optional(),
    nutrient: z.object({ id: z.number() }).optional(), amount: z.number().optional(),
  })),
});
function parseUsda(input: unknown): CatalogFood | null {
  const parsed = usdaProduct.safeParse(input);
  if (!parsed.success) return null;
  const p = parsed.data;
  const byId = new Map(p.foodNutrients.map((n) => [n.nutrientId ?? n.nutrient?.id, n.value ?? n.amount]));
  return makeFood(`usda:${p.fdcId}`, p.description, null, usdaSource, `https://fdc.nal.usda.gov/food-details/${p.fdcId}/nutrients`, {
    kcal_100g: byId.get(1008) ?? byId.get(2047) ?? byId.get(2048), protein_100g: byId.get(1003),
    carbs_100g: byId.get(1005), fat_100g: byId.get(1004), fiber_100g: byId.get(1079) ?? null,
  });
}

async function json(url: URL) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(5500), next: { revalidate: 3600 } });
  if (!response.ok) throw new Error("Food catalog unavailable");
  return response.json();
}

export async function searchCatalog(query: string): Promise<CatalogFood[]> {
  const offUrl = new URL("https://world.openfoodfacts.org/cgi/search.pl");
  offUrl.search = new URLSearchParams({ search_terms: query, search_simple: "1", action: "process", json: "1", page_size: "18", fields: offFields }).toString();
  const requests: Promise<CatalogFood[]>[] = [json(offUrl).then((result) =>
    (Array.isArray(result.products) ? result.products : []).map(parseOff).filter((food: CatalogFood | null): food is CatalogFood => food !== null))];
  const key = process.env.USDA_FDC_API_KEY;
  if (key) {
    const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
    url.search = new URLSearchParams({ api_key: key, query, pageSize: "15", dataType: "Foundation,SR Legacy" }).toString();
    requests.push(json(url).then((result) =>
      (Array.isArray(result.foods) ? result.foods : []).map(parseUsda).filter((food: CatalogFood | null): food is CatalogFood => food !== null)));
  }
  const results = await Promise.allSettled(requests);
  if (results.every((result) => result.status === "rejected")) throw new Error("Food catalogs unavailable");
  return results.flatMap((result) => result.status === "fulfilled" ? result.value : []);
}

export async function getCatalogFood(id: string): Promise<CatalogFood | null> {
  const [source, code] = id.split(":");
  if (source === "off" && /^\d{8,14}$/.test(code ?? "")) {
    const url = new URL(`https://world.openfoodfacts.org/api/v2/product/${code}.json`);
    url.searchParams.set("fields", offFields);
    return parseOff((await json(url)).product);
  }
  const key = process.env.USDA_FDC_API_KEY;
  if (source === "usda" && key && /^\d{1,12}$/.test(code ?? "")) {
    const url = new URL(`https://api.nal.usda.gov/fdc/v1/food/${code}`);
    url.searchParams.set("api_key", key);
    return parseUsda(await json(url));
  }
  return null;
}
