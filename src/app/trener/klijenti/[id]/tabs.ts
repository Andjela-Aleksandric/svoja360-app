import { t } from "@/lib/i18n/sr";

const labels = t.profile.tabs;

export const profileGroups = [
  { label: labels.overview, tabs: ["overview", "initial", "notes"] },
  { label: t.profile.trainingSection, tabs: ["strength", "running"] },
  { label: labels.nutrition, tabs: ["nutrition"] },
  { label: labels.progress, tabs: ["progress", "checkins", "measurements", "files"] },
] as const;

export type ProfileTab = (typeof profileGroups)[number]["tabs"][number];

export function profileGroupFor(tab: string | undefined) {
  return profileGroups.find((group) => group.tabs.some((key) => key === tab));
}
