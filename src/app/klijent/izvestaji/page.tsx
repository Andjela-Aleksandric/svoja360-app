import Link from "next/link";
import { ChevronDown, ChevronRight, ClipboardCheck } from "lucide-react";
import { requireClient } from "@/lib/auth";
import { getClientTasks } from "@/lib/data/client-home";
import { getMeasurements } from "@/lib/data/clients";
import { listSubmissions } from "@/lib/data/questionnaire";
import { t } from "@/lib/i18n/sr";
import { formatDate, formatNumber, formatDayAndHour } from "@/lib/utils/format";
import { TrendChart } from "@/components/charts/trend-chart";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CheckinBadge } from "@/components/clients/status";
import { StartButton } from "../upitnik/start-button";

export const metadata = { title: t.checkins.title };

export default async function ClientCheckinsPage() {
  const viewer = await requireClient();
  const [{ checkin }, history, measurements] = await Promise.all([
    getClientTasks(viewer.client.id, viewer.client.start_date), listSubmissions(viewer.client.id, "checkin"), getMeasurements(viewer.client.id),
  ]);
  // Weight stays a quiet detail of the check-in history, never a headline number.
  const weights = [...measurements].reverse().filter((m) => m.weight_kg != null).slice(-12).map((m) => ({ date: m.measured_on, value: m.weight_kg }));
  const p = checkin.period;
  const current = history.find((h) => h.period_start === p.start);
  const editable = current && current.status !== "reviewed";

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t.checkins.title} description={t.checkins.clientSubtitle} />
      {checkin.status !== "notDue" ? (
        <Card className="mb-6 overflow-hidden">
          <CardBody className="grid gap-4 pt-5 sm:pt-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-lg font-bold">{t.checkins.period(formatDate(p.start), formatDate(p.end))}</div>
                <div className="mt-1 text-sm text-muted">{checkin.status === "submitted" || checkin.status === "reviewed"
                  ? t.checkins.nextOpens(formatDayAndHour(checkin.nextOpensAt, true))
                  : checkin.overdue ? t.checkins.late : t.checkins.due(formatDayAndHour(checkin.deadline))}</div>
              </div>
              <CheckinBadge status={checkin.status} />
            </div>
            {!current ? (
              <StartButton kind="checkin" label={t.checkins.start} href="/klijent/izvestaji/trenutni" size="lg" variant="accent" />
            ) : (
              <Link href={`/klijent/izvestaji/${current.id}`} className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-on-ink">
                {current.status === "draft" ? t.checkins.continue : editable ? t.checkins.edit : t.checkins.view}
              </Link>
            )}
          </CardBody>
        </Card>
      ) : (
        <Card className="mb-6"><CardBody className="pt-5 text-sm text-muted sm:pt-6">{t.clientHome.checkinNotDue} {t.checkins.nextOpens(formatDayAndHour(checkin.nextOpensAt, true))}</CardBody></Card>
      )}

      <h2 className="mb-3 text-sm font-bold">{t.checkins.history}</h2>
      {history.filter((h) => h.status !== "draft").length === 0 ? (
        <EmptyState icon={<ClipboardCheck />} title={t.checkins.noHistory} />
      ) : (
        <ul className="stagger overflow-hidden rounded-[20px] border border-line bg-surface">
          {history.filter((h) => h.status !== "draft").map((h) => (
            <li key={h.id} className="border-b border-line/70 last:border-0">
              <Link href={`/klijent/izvestaji/${h.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-hover">
                <span className="flex-1 font-semibold tabular">{formatDate(h.period_start)} – {formatDate(h.period_end)}</span>
                <CheckinBadge status={h.status} />
                <ChevronRight className="size-4 text-faint" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {weights.length > 1 && (
        <details className="group mt-6 rounded-[20px] border border-line bg-surface">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            <span className="flex-1">Jutarnja kilaža iz izveštaja</span>
            <span className="text-muted tabular">{formatNumber(Number(weights[weights.length - 1].value), 1)} kg</span>
            <ChevronDown className="size-4 text-faint transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="px-4 pb-4"><TrendChart data={weights} unit="kg" ariaLabel="Jutarnja kilaža" height={140} /></div>
        </details>
      )}
    </div>
  );
}
