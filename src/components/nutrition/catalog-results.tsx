"use client";

import { useState, useTransition } from "react";
import { importCatalogFood, searchFoodCatalog } from "@/app/actions/food-catalog";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n/sr";
import { formatNumber } from "@/lib/utils/format";
import type { CatalogFood } from "@/lib/nutrition/external-foods";
import type { Food } from "@/lib/nutrition/types";

export function CatalogResults({ query, onPick }: { query: string; onPick: (food: Food) => void }) {
  const [results, setResults] = useState<CatalogFood[] | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (query.trim().length < 3) return null;
  return (
    <div className="grid gap-2 border-t border-line p-2">
      {results === null && <Button variant="secondary" loading={pending} onClick={() => start(async () => {
        setError("");
        const result = await searchFoodCatalog(query);
        if (result.ok) setResults(result.data);
        else setError(result.error);
      })}>{t.foodLog.externalSearch}</Button>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {results?.length === 0 && <p className="p-2 text-sm text-muted">{t.foodLog.noResults}</p>}
      {results?.map((food) => (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2" key={food.external_id}>
          <div className="min-w-0 flex-[1_1_10rem]">
            <div className="break-words text-sm font-semibold">{food.name}{food.brand && ` · ${food.brand}`}</div>
            <div className="text-xs text-muted">{formatNumber(food.kcal_100g, 0)} kcal / 100 g · {food.fiber_100g === null ? t.foodLog.fiberUnknown : `${t.nutrition.fiber} ${formatNumber(food.fiber_100g, 1)} g`}</div>
            <a className="text-xs text-accent" href={food.sourceUrl} target="_blank" rel="noreferrer">{food.source}</a>
          </div>
          <Button variant="secondary" size="sm" disabled={pending} onClick={() => start(async () => {
            setError("");
            const result = await importCatalogFood(food.external_id);
            if (result.ok) onPick(result.data);
            else setError(result.error);
          })}>{t.nutrition.chooseFood}</Button>
        </div>
      ))}
    </div>
  );
}
