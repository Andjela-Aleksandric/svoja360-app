import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { requireCoach } from "@/lib/auth";
import { getClient, getMeasurements } from "@/lib/data/clients";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { NoteRow } from "@/lib/data/types";
import { t } from "@/lib/i18n/sr";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { LinkTabs } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem } from "@/components/ui/dropdown";
import { ClientStatusBadge } from "@/components/clients/status";
import { WhatsAppButton } from "@/components/clients/wa-button";
import { MeasurementsPanel } from "@/components/measurements/measurements-panel";
import { ClientActions } from "./client-actions";
import { AssignTemplates, type AssignOptions } from "./assign-templates";
import { pickCurrent, type PlanRow } from "@/lib/plans/current";
import { todayISO } from "@/lib/utils/format";
import { NotesPanel } from "./notes-panel";
import { OverviewTab } from "./overview-tab";
import { profileGroups, profileGroupFor, type ProfileTab } from "./tabs";
import { CheckinsTab, FilesTab, InitialTab } from "./questionnaire-tabs";
import { StrengthTab } from "./strength-tab";
import { RunningTab } from "./running-tab";
import { NutritionTab } from "./nutrition-tab";
import { ProgressTab } from "./progress-tab";

export default async function ClientProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; v?: string; dodela?: string }> }) {
  await requireCoach();
  const { id } = await params;
  const { tab: rawTab, v, dodela } = await searchParams;
  const client = await getClient(id);
  if (!client) notFound();
  const requestedGroup = profileGroupFor(rawTab);
  const tab = requestedGroup ? rawTab as ProfileTab : "overview";
  const group = requestedGroup ?? profileGroups[0];
  const tabHref = (key: ProfileTab) => `/trener/klijenti/${id}?tab=${key}`;

  const admin = createAdminClient();
  let account: "linked" | "invited" | "none" = "none";
  if (client.user_id) {
    account = "linked";
    if (admin) {
      const { data } = await admin.auth.admin.getUserById(client.user_id);
      if (data?.user && !data.user.last_sign_in_at) account = "invited";
    }
  }

  const supabase = await createClient();
  const [notesRes, coachesRes] = await Promise.all([
    supabase.from("coach_notes").select("id, client_id, submission_id, body, is_pinned, created_by, created_at, updated_at").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name, email").eq("role", "coach"),
  ]);
  const notes = (notesRes.data ?? []) as NoteRow[];
  const assignOptions = await loadAssignOptions(id);
  const authors = Object.fromEntries((coachesRes.data ?? []).map((p) => [p.id, (p.full_name as string) || (p.email as string)]));

  return (
    <>
      <Link href="/trener/klijenti" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" />{t.clients.title}</Link>
      <header className="mb-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-3">
          <Avatar name={client.full_name} size={60} />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-3xl">{client.full_name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <ClientStatusBadge status={client.status} />
              <Badge tone={account === "linked" ? "success" : account === "invited" ? "info" : "outline"}>{t.clients.account[account]}</Badge>
            </div>
          </div>
        </div>
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
          <WhatsAppButton phone={client.phone_e164} />
          {client.status !== "archived" && <AssignTemplates clientId={id} options={assignOptions} defaultOpen={dodela === "1"} />}
          <ClientActions client={client} canInvite={!!admin} />
        </div>
      </header>

      <div className="mb-5 grid min-w-0 gap-3 xl:flex xl:flex-wrap xl:items-start xl:justify-between">
        <LinkTabs layoutId="profile-tabs" active={group.tabs[0]} items={profileGroups.map(({ tabs, label }) => ({ key: tabs[0], label, href: tabHref(tabs[0]) }))} />
        {group.tabs.length > 1 && (
          <Dropdown>
            <DropdownTrigger asChild>
              <Button variant="secondary" size="sm" className="w-fit max-w-full">
                {t.profile.tabs[tab]}<ChevronDown className="size-4" />
              </Button>
            </DropdownTrigger>
            <DropdownContent>
              {group.tabs.map((key) => (
                <DropdownItem key={key} asChild>
                  <Link href={tabHref(key)} aria-current={key === tab ? "page" : undefined}>{t.profile.tabs[key]}</Link>
                </DropdownItem>
              ))}
            </DropdownContent>
          </Dropdown>
        )}
      </div>

      {tab === "overview" && <OverviewTab client={client} pinned={notes.filter((n) => n.is_pinned)} />}
      {tab === "initial" && <InitialTab clientId={id} version={v} />}
      {tab === "checkins" && <CheckinsTab clientId={id} />}
      {tab === "strength" && <StrengthTab clientId={id} />}
      {tab === "running" && <RunningTab clientId={id} />}
      {tab === "nutrition" && <NutritionTab clientId={id} />}
      {tab === "progress" && <ProgressTab clientId={id} />}
      {tab === "files" && <FilesTab clientId={id} />}
      {tab === "measurements" && <MeasurementsPanel clientId={id} rows={await getMeasurements(id)} />}
      {tab === "notes" && <NotesPanel clientId={id} notes={notes} authors={authors} />}
    </>
  );
}

/** Templates to pick from, and what is in force for this client today. */
async function loadAssignOptions(clientId: string): Promise<AssignOptions> {
  const supabase = await createClient();
  const tables = { training: "training_programs", running: "running_programs", nutrition: "nutrition_plans" } as const;
  const today = todayISO();
  const entries = await Promise.all((Object.keys(tables) as (keyof typeof tables)[]).map(async (key) => {
    const [tpl, active] = await Promise.all([
      supabase.from(tables[key]).select("id, name").is("client_id", null).eq("status", "draft").order("name"),
      supabase.from(tables[key]).select("id, client_id, name, status, start_date, updated_at").eq("client_id", clientId).eq("status", "active"),
    ]);
    const current = pickCurrent((active.data ?? []) as (PlanRow & { name: string })[], today);
    return [key, (tpl.data ?? []) as { id: string; name: string }[], current?.name ?? null] as const;
  }));
  return {
    templates: Object.fromEntries(entries.map(([k, list]) => [k, list])) as AssignOptions["templates"],
    current: Object.fromEntries(entries.map(([k, , cur]) => [k, cur])) as AssignOptions["current"],
  };
}
