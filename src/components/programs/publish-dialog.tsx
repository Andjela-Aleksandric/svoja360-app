"use client";
import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { t } from "@/lib/i18n/sr";
import { todayISO } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

/** Asks for the date a plan is valid from, then publishes it. */
export function PublishDialog({ open, onOpenChange, defaultDate, loading, onPublish }: { open: boolean; onOpenChange: (o: boolean) => void; defaultDate: string | null; loading: boolean; onPublish: (date: string) => void }) {
  const [date, setDate] = useState(defaultDate ?? todayISO());
  useEffect(() => { if (open) setDate(defaultDate ?? todayISO()); }, [open, defaultDate]);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={t.strength.publishTitle} description={t.strength.publishHelp} size="sm"
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>{t.common.cancel}</Button><Button variant="accent" loading={loading} disabled={!valid} onClick={() => onPublish(date)}><Play className="size-4" />{t.strength.activate}</Button></>}>
      <Field label={t.strength.validFrom} htmlFor="publish_from"><Input id="publish_from" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
    </Modal>
  );
}
