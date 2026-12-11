"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { LoggedSet, SessionRow } from "@/lib/data/strength";
import { cn } from "@/lib/utils/cn";
import { formatDate, formatNumber, todayISO } from "@/lib/utils/format";
import { totalVolume } from "@/lib/utils/training";

const COLUMNS = 4;

function weekStart(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

function weeksAgo(iso: string) {
  return Math.round((weekStart(todayISO()) - weekStart(iso)) / (7 * 24 * 3600 * 1000));
}

function weekLabel(iso: string) {
  const n = weeksAgo(iso);
  if (n <= 0) return "Ova nedelja";
  if (n === 1) return "Pre nedelju dana";
  return `Pre ${n} ned.`;
}

function Change({ now, before, unit = "" }: { now: number | null; before: number | null; unit?: string }) {
  if (now === null || before === null) return null;
  const diff = Math.round((now - before) * 100) / 100;
  const Icon = diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : Minus;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold tabular", diff > 0 ? "text-success" : diff < 0 ? "text-danger" : "text-muted")}>
      <Icon className="size-3" aria-hidden />{diff === 0 ? "isto" : `${diff > 0 ? "+" : ""}${formatNumber(diff, 2)}${unit}`}
    </span>
  );
}

/** The same workout laid out week by week, newest first, with the change against the week before. */
export function WorkoutProgress({ sessions, sets, names }: {
  sessions: Pick<SessionRow, "id" | "name" | "performed_on" | "training_day_id" | "status">[];
  sets: LoggedSet[];
  names: Record<string, string>;
}) {
  const workouts = useMemo(() => {
    const map = new Map<string, { key: string; name: string; items: typeof sessions }>();
    for (const s of sessions) {
      if (s.status !== "completed") continue;
      const key = s.training_day_id ?? `name:${s.name}`;
      const entry = map.get(key);
      if (entry) entry.items.push(s);
      else map.set(key, { key, name: s.name, items: [s] });
    }
    for (const w of map.values()) w.items.sort((a, b) => b.performed_on.localeCompare(a.performed_on));
    return [...map.values()].sort((a, b) => b.items[0].performed_on.localeCompare(a.items[0].performed_on));
  }, [sessions]);

  const [picked, setPicked] = useState("");
  const current = workouts.find((w) => w.key === picked) ?? workouts[0];

  const columns = useMemo(() => {
    if (!current) return [];
    return current.items.slice(0, COLUMNS).map((session) => ({
      session,
      sets: sets.filter((s) => s.session_id === session.id && s.is_completed && !s.is_skipped && s.set_type !== "warmup"),
    }));
  }, [current, sets]);

  const exerciseIds = useMemo(() => {
    const order = new Map<string, number>();
    for (const c of columns) for (const s of c.sets) if (!order.has(s.exercise_id)) order.set(s.exercise_id, s.exercise_position);
    return [...order.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id);
  }, [columns]);

  const maxOf = (xs: LoggedSet[]) => {
    const w = xs.flatMap((s) => (s.weight_kg === null ? [] : [s.weight_kg]));
    return w.length ? Math.max(...w) : null;
  };

  return (
    <Card>
      <CardHeader title="Isti trening kroz nedelje" description="Najnoviji je prvi. Strelica pokazuje promenu u odnosu na prethodnu nedelju." />
      <CardBody className="grid gap-4">
        {!current ? <p className="text-sm text-muted">Još nema završenih treninga.</p> : <>
          {workouts.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Izbor treninga">
              {workouts.map((w) => (
                <button key={w.key} type="button" aria-pressed={w.key === current.key} onClick={() => setPicked(w.key)}
                  className={cn("h-9 rounded-full border-[1.5px] px-4 text-sm font-semibold transition-colors", w.key === current.key ? "border-accent bg-accent text-on-ink" : "border-line text-ink-2 hover:border-accent")}>
                  {w.name}
                </button>
              ))}
            </div>
          )}
          {columns.length < 2 && <p className="text-sm text-muted">Ovaj trening je završen samo jednom, pa još nema sa čim da se poredi.</p>}
          <div className="-mx-4 overflow-x-auto px-4 pb-1">
            <table className="w-full min-w-[520px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 w-[34%] bg-surface pb-2 pr-3 text-left align-bottom text-xs font-semibold text-muted">Vežba</th>
                  {columns.map((c) => (
                    <th key={c.session.id} className="pb-2 pr-3 text-left align-bottom">
                      <div className="font-semibold">{weekLabel(c.session.performed_on)}</div>
                      <div className="text-xs font-normal text-muted">{formatDate(c.session.performed_on)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {exerciseIds.map((id) => (
                  <tr key={id}>
                    <th scope="row" className="sticky left-0 z-10 border-t border-line bg-surface py-2.5 pr-3 text-left align-top font-semibold">{names[id] ?? "Vežba"}</th>
                    {columns.map((c, i) => {
                      const xs = c.sets.filter((s) => s.exercise_id === id);
                      const older = columns[i + 1]?.sets.filter((s) => s.exercise_id === id) ?? [];
                      return (
                        <td key={c.session.id} className="border-t border-line py-2.5 pr-3 align-top">
                          {!xs.length ? <span className="text-faint">–</span> : <>
                            <div className="grid gap-0.5 tabular">{xs.map((s) => <div key={s.position}>{s.reps ?? "–"} × {s.weight_kg === null ? "–" : formatNumber(s.weight_kg, 2)}</div>)}</div>
                            {older.length > 0 && <div className="mt-1"><Change now={maxOf(xs)} before={maxOf(older)} unit=" kg" /></div>}
                          </>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr>
                  <th scope="row" className="sticky left-0 z-10 border-t-2 border-line bg-surface py-2.5 pr-3 text-left align-top font-bold">Ukupno opterećenje</th>
                  {columns.map((c, i) => {
                    const older = columns[i + 1];
                    return (
                      <td key={c.session.id} className="border-t-2 border-line py-2.5 pr-3 align-top">
                        <div className="font-bold tabular">{formatNumber(totalVolume(c.sets), 0)} kg</div>
                        {older && <div className="mt-1"><Change now={totalVolume(c.sets)} before={totalVolume(older.sets)} unit=" kg" /></div>}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </>}
      </CardBody>
    </Card>
  );
}
