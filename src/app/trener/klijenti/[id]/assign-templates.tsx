"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Dumbbell, Footprints, LayoutTemplate, Salad } from "lucide-react";
import { assignTemplatesAction } from "@/app/trener/trening/actions";
import { t } from "@/lib/i18n/sr";
import { addDays, formatDate, isoWeekday, todayISO } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/choice";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

type Area = "training" | "running" | "nutrition";
export interface AssignOptions {
  templates: Record<Area, { id: string; name: string }[]>;
  /** Name of the plan in force today, per area. */
  current: Record<Area, string | null>;
}

const AREAS: { key: Area; icon: React.ReactNode; base: string }[] = [
  { key: "training", icon: <Dumbbell className="size-4" />, base: "/trener/trening" },
  { key: "running", icon: <Footprints className="size-4" />, base: "/trener/trcanje" },
  { key: "nutrition", icon: <Salad className="size-4" />, base: "/trener/ishrana" },
];
const BASE_BY_TABLE = { training_programs: "/trener/trening", running_programs: "/trener/trcanje", nutrition_plans: "/trener/ishrana" } as const;

/** Plans usually start on a Monday, so the next one is offered first. */
function nextMonday(today = todayISO()) {
  return addDays(today, 8 - isoWeekday(today));
}

export function AssignTemplates({ clientId, options, defaultOpen = false }: { clientId: string; options: AssignOptions; defaultOpen?: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(defaultOpen);
  const [picked, setPicked] = useState<Record<Area, string>>({ training: "", running: "", nutrition: "" });
  const [validFrom, setValidFrom] = useState(nextMonday());
  const [publish, setPublish] = useState(false);
  const [created, setCreated] = useState<{ table: keyof typeof BASE_BY_TABLE; id: string; name: string }[] | null>(null);
  const [pending, start] = useTransition();
  const any = Object.values(picked).some(Boolean);

  const reset = () => { setPicked({ training: "", running: "", nutrition: "" }); setCreated(null); setPublish(false); setValidFrom(nextMonday()); };
  const submit = () => start(async () => {
    const r = await assignTemplatesAction({ clientId, validFrom, publish, training: picked.training || null, running: picked.running || null, nutrition: picked.nutrition || null });
    if (!r.ok) { toast(r.error, "error"); return; }
    router.refresh();
    if (publish) { toast(t.assign.published(formatDate(validFrom))); setOpen(false); reset(); return; }
    setCreated(r.data.created);
  });

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><LayoutTemplate className="size-4" />{t.assign.button}</Button>
      <Modal open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }} title={t.assign.title} description={created ? t.assign.draftsReady : t.assign.help}
        footer={created ? <Button onClick={() => { setOpen(false); reset(); }}>{t.common.close}</Button> : (
          <><Button variant="secondary" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button variant={publish ? "accent" : "primary"} disabled={!any || !validFrom} loading={pending} onClick={submit}>{publish ? t.assign.submitPublish : t.assign.submitDrafts}</Button></>
        )}>
        {created ? (
          <ul className="grid grid-cols-1 gap-2">
            {created.map((c) => (
              <li key={c.id}>
                <Link href={`${BASE_BY_TABLE[c.table]}/${c.id}`} className="flex min-h-12 items-center gap-3 rounded-[14px] border border-line px-4 py-3 transition-colors hover:border-line-strong hover:bg-hover active:scale-[0.99]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.name}</span>
                    <span className="text-xs text-muted">{t.assign.validFrom} {formatDate(validFrom)}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold">{t.assign.openDraft}</span>
                  <ArrowRight className="size-4 shrink-0 text-faint" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid gap-4">
            {AREAS.map(({ key, icon }) => {
              const list = options.templates[key];
              return (
                <Field key={key} label={<span className="inline-flex items-center gap-2">{icon}{t.assign[key]}</span>} htmlFor={`assign_${key}`}
                  help={options.current[key] ? t.assign.current(options.current[key]!) : undefined}>
                  <NativeSelect id={`assign_${key}`} value={picked[key]} disabled={!list.length} onChange={(e) => setPicked((p) => ({ ...p, [key]: e.target.value }))}>
                    <option value="">{list.length ? t.assign.none : t.assign.noTemplates}</option>
                    {list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </NativeSelect>
                </Field>
              );
            })}
            <Field label={t.assign.validFrom} htmlFor="assign_from" help={t.assign.validFromHelp}>
              <Input id="assign_from" type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
            </Field>
            <CheckboxField id="assign_publish" checked={publish} onCheckedChange={setPublish} label={t.assign.publishNow} description={t.assign.publishNowHelp} />
          </div>
        )}
      </Modal>
    </>
  );
}
