// Which assigned plan (training, running or nutrition) is in force on a given day.
// A plan published with a future start date waits, and the one before it stays in force until then.

export interface PlanRow { id: string; client_id: string | null; status: string; start_date: string | null; updated_at?: string | null }

const startKey = (r: PlanRow) => r.start_date ?? "";

/** The active plan in force on `today`: the one that started most recently. */
export function pickCurrent<T extends PlanRow>(rows: T[], today: string): T | null {
  let best: T | null = null;
  for (const r of rows) {
    if (r.status !== "active" || (r.start_date && r.start_date > today)) continue;
    if (!best || startKey(r) > startKey(best) || (startKey(r) === startKey(best) && (r.updated_at ?? "") > (best.updated_at ?? ""))) best = r;
  }
  return best;
}

/** Active plans that have been replaced by a newer one already in force. They can be marked completed. */
export function supersededIds(rows: PlanRow[], today: string): string[] {
  const current = pickCurrent(rows, today);
  if (!current) return [];
  return rows.filter((r) => r.status === "active" && r.id !== current.id && startKey(r) <= startKey(current)).map((r) => r.id);
}

export type PlanPhase = "draft" | "scheduled" | "active" | "completed" | "archived";

/** What the coach should see for a plan today, whether or not the replaced ones were settled yet. */
export function planPhase(row: PlanRow, siblings: PlanRow[], today: string): PlanPhase {
  if (row.status !== "active") return row.status as PlanPhase;
  if (row.start_date && row.start_date > today) return "scheduled";
  return supersededIds(siblings, today).includes(row.id) ? "completed" : "active";
}
