"use client";

import { useMemo, useState } from "react";
import { TrendChart } from "@/components/charts/trend-chart";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/input";
import type { LoggedSet, SessionRow } from "@/lib/data/strength";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { totalReps, totalVolume } from "@/lib/utils/training";

const kg = (value: number) => `${formatNumber(value, 2)} kg`;
const delta = (value: number) => `${value > 0 ? "+" : ""}${formatNumber(value, 2)}`;

function summarize(sets: LoggedSet[]) {
  const weights = sets.flatMap((set) => set.weight_kg === null ? [] : [set.weight_kg]);
  return { sets: sets.length, reps: totalReps(sets), volume: totalVolume(sets), max: weights.length ? Math.max(...weights) : null };
}

export function WorkoutComparison({ sessions, sets, names }: {
  sessions: Pick<SessionRow, "id" | "name" | "performed_on">[];
  sets: LoggedSet[];
  names: Record<string, string>;
}) {
  const [before, setBefore] = useState(sessions[1]?.id ?? "");
  const [after, setAfter] = useState(sessions[0]?.id ?? "");
  const [exercise, setExercise] = useState("");
  const grouped = useMemo(() => {
    const bySession = new Map<string, LoggedSet[]>();
    for (const set of sets) {
      if (!set.is_completed || set.is_skipped || set.set_type === "warmup") continue;
      const group = bySession.get(set.session_id);
      if (group) group.push(set);
      else bySession.set(set.session_id, [set]);
    }
    return bySession;
  }, [sets]);

  const previous = grouped.get(before) ?? [];
  const current = grouped.get(after) ?? [];
  const ids = [...new Set([...previous, ...current].map((set) => set.exercise_id))];
  const exerciseIds = [...new Set(Array.from(grouped.values()).flatMap((items) => items.map((set) => set.exercise_id)))];
  const name = (id: string) => names[id] ?? "Vežba";
  exerciseIds.sort((a, b) => name(a).localeCompare(name(b), "sr"));
  const selected = exerciseIds.includes(exercise) ? exercise : exerciseIds[0];
  const history = sessions.flatMap((session) => {
    const entries = grouped.get(session.id)?.filter((set) => set.exercise_id === selected) ?? [];
    return entries.length ? [{ ...session, entries, ...summarize(entries) }] : [];
  });
  const chart = [...history].reverse().map((entry) => ({ date: entry.performed_on, value: entry.max }));

  function sessionChoices(exclude: string) {
    return sessions.map((session) => <option key={session.id} value={session.id} disabled={session.id === exclude}>{formatDate(session.performed_on)} · {session.name}</option>);
  }

  return (
    <div className="grid min-w-0 gap-4">
      <Card>
        <CardHeader title="Poređenje treninga" description="Izaberi dva treninga. Razlika se računa od prvog do drugog." />
        <CardBody className="grid gap-4">
          {sessions.length < 2 ? <p className="text-sm text-muted">Za poređenje su potrebna najmanje dva završena treninga.</p> : <>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <Field label="Prvi trening" htmlFor="comparison-before"><NativeSelect id="comparison-before" value={before} onChange={(event) => setBefore(event.target.value)}>{sessionChoices(after)}</NativeSelect></Field>
              <Field label="Drugi trening" htmlFor="comparison-after"><NativeSelect id="comparison-after" value={after} onChange={(event) => setAfter(event.target.value)}>{sessionChoices(before)}</NativeSelect></Field>
            </div>
            <div className="grid gap-3">
              {["", ...ids].map((id) => {
                const a = id ? summarize(previous.filter((set) => set.exercise_id === id)) : summarize(previous);
                const b = id ? summarize(current.filter((set) => set.exercise_id === id)) : summarize(current);
                const metrics = [
                  { label: "Radne serije", a: a.sets, b: b.sets, unit: "" },
                  { label: "Ponavljanja", a: a.reps, b: b.reps, unit: "" },
                  { label: "Najveća kilaža", a: a.max, b: b.max, unit: " kg" },
                  { label: "Ukupno opterećenje", a: a.volume, b: b.volume, unit: " kg" },
                ];
                return (
                  <section key={id || "total"} className="min-w-0 rounded-xl border border-line p-3">
                    <h3 className="break-words font-semibold">{id ? name(id) : "Ceo trening"}</h3>
                    {id && (!a.sets || !b.sets) ? <p className="mt-1 text-sm text-muted">{a.sets ? "Samo u prvom treningu" : "Samo u drugom treningu"}</p> : null}
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 lg:grid-cols-4">
                      {metrics.map((metric) => (
                        <div className="min-w-0" key={metric.label}>
                          <dt className="text-xs text-muted">{metric.label}</dt>
                          <dd className="text-sm tabular">{metric.a === null ? "–" : formatNumber(metric.a, 2)} → {metric.b === null ? "–" : formatNumber(metric.b, 2)}{metric.unit}</dd>
                          {metric.a !== null && metric.b !== null && (!id || (a.sets > 0 && b.sets > 0)) && <dd className="text-xs font-semibold text-muted tabular">{delta(metric.b - metric.a)}{metric.unit}</dd>}
                        </div>
                      ))}
                    </dl>
                  </section>
                );
              })}
            </div>
          </>}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Istorija opterećenja" description="Završene radne serije, bez zagrevanja." />
        <CardBody className="grid gap-4">
          {!selected ? <p className="text-sm text-muted">Još nema zabeleženih radnih serija.</p> : <>
            <Field label="Vežba" htmlFor="comparison-exercise"><NativeSelect id="comparison-exercise" value={selected} onChange={(event) => setExercise(event.target.value)}>
              {exerciseIds.map((id) => <option key={id} value={id}>{name(id)}</option>)}
            </NativeSelect></Field>
            <TrendChart data={chart} unit="kg" ariaLabel="Najveća kilaža po treningu" />
            <ul className="grid gap-2">
              {history.map((entry) => (
                <li key={entry.id} className="rounded-xl border border-line px-3 py-2 text-sm">
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-1"><span className="font-semibold">{formatDate(entry.performed_on)} · {entry.name}</span><span className="text-muted">{kg(entry.volume)} ukupno</span></div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted tabular">
                    {entry.entries.map((set) => <span key={`${set.exercise_position}-${set.position}`}>{set.reps ?? "–"} pon. × {set.weight_kg === null ? "–" : kg(set.weight_kg)}</span>)}
                  </div>
                </li>
              ))}
            </ul>
          </>}
        </CardBody>
      </Card>
    </div>
  );
}
