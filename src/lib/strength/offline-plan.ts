import type { ProgramTree } from "@/lib/strength/types";
import { addDays, daysBetween, isoWeekday } from "@/lib/utils/format";
import { weekStart } from "@/lib/utils/periods";

const workoutPath = "/klijent/treninzi";

export function offlinePlanPaths(program: ProgramTree | null, today: string) {
  const paths = new Set([workoutPath]);
  if (!program?.weeks.length) return [...paths];

  const start = program.start_date ?? weekStart(today);
  for (let offset = 0; offset <= 7; offset++) {
    const date = addDays(today, offset);
    const elapsed = daysBetween(start, date);
    if (elapsed < 0) continue;

    const weekNumber = program.start_date ? Math.floor(elapsed / 7) + 1 : 1;
    const week = program.weeks[weekNumber - 1];
    if (!week) continue;

    paths.add(`${workoutPath}?nedelja=${weekNumber}`);
    for (const day of week.days) {
      if (day.day_of_week == null || day.day_of_week === isoWeekday(date)) {
        paths.add(`${workoutPath}/${day.id}`);
      }
    }
  }
  return [...paths];
}
