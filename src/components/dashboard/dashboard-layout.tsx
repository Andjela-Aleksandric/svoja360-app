"use client";

import { useState, useTransition, type ReactNode } from "react";
import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import { saveDashboardLayout } from "@/app/actions/dashboard";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { t } from "@/lib/i18n/sr";

type Section = { id: string; label: string; content: ReactNode };
type Preference = { id: string; hidden: boolean };

function normalize(initial: unknown, sections: Section[]): Preference[] {
  const remaining = new Set(sections.map((section) => section.id));
  const layout: Preference[] = [];
  if (Array.isArray(initial)) {
    for (const item of initial) {
      if (item && typeof item.hidden === "boolean" && remaining.delete(item.id)) layout.push({ id: item.id, hidden: item.hidden });
    }
  }
  for (const id of remaining) layout.push({ id, hidden: false });
  return layout;
}

export function DashboardLayout({ sections, initial }: { sections: Section[]; initial: unknown }) {
  const [layout, setLayout] = useState(() => normalize(initial, sections));
  const [draft, setDraft] = useState<Preference[] | null>(null);
  const [pending, start] = useTransition();
  const { toast } = useToast();
  const byId = new Map(sections.map((section) => [section.id, section]));
  const editor = t.dashboardLayout;

  function move(index: number, direction: -1 | 1) {
    setDraft((current) => {
      if (!current || index + direction < 0 || index + direction >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(index + direction, 0, item);
      return next;
    });
  }

  function save() {
    if (!draft) return;
    start(async () => {
      const result = await saveDashboardLayout(draft);
      if (!result.ok) {
        toast(result.error, "error");
        return;
      }
      setLayout(draft);
      setDraft(null);
      toast(t.common.saved);
    });
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button variant="secondary" size="sm" onClick={() => setDraft(layout)}><SlidersHorizontal className="size-4" />{editor.edit}</Button>
      </div>
      <div className="grid min-w-0 gap-4">
        {layout.map(({ id, hidden }) => {
          const content = byId.get(id)?.content;
          return !hidden && content ? <div key={id} className="min-w-0">{content}</div> : null;
        })}
      </div>
      <Modal open={draft !== null} onOpenChange={(open) => { if (!open && !pending) setDraft(null); }} title={editor.edit}
        footer={<>
          <Button variant="ghost" disabled={pending} onClick={() => setDraft(normalize(null, sections))}>{editor.reset}</Button>
          <Button loading={pending} onClick={save}>{t.common.save}</Button>
        </>}>
        <ul className="grid gap-2">
          {draft?.map((item, index) => {
            const label = byId.get(item.id)?.label ?? item.id;
            return (
              <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2.5">
                <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={!item.hidden} disabled={pending}
                    onChange={(event) => {
                      const hidden = !event.target.checked;
                      setDraft((current) => current?.map((value) => value.id === item.id ? { ...value, hidden } : value) ?? null);
                    }} />
                  {label}
                </label>
                <Button variant="ghost" size="icon-sm" aria-label={`${t.strength.moveUp} · ${label}`} disabled={pending || index === 0} onClick={() => move(index, -1)}><ArrowUp /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`${t.strength.moveDown} · ${label}`} disabled={pending || index === draft.length - 1} onClick={() => move(index, 1)}><ArrowDown /></Button>
              </li>
            );
          })}
        </ul>
      </Modal>
    </>
  );
}
