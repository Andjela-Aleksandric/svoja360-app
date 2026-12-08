import { addDays, isoWeekday, todayISO, TIME_ZONE } from "./format";

/** A weekday and hour in Belgrade time. 1 = Monday ... 7 = Sunday. */
export interface CheckinTime {
  weekday: number;
  hour: number;
}
export type CheckinDeadline = CheckinTime;

/**
 * When a weekly check-in opens and when it is due.
 * `opens` counts from the Monday of the reported week (7 = its Sunday).
 * `deadline` counts from the Sunday the week ends on (1 = the Monday right after).
 */
export interface CheckinSchedule {
  opens: CheckinTime;
  deadline: CheckinTime;
}

export const DEFAULT_SCHEDULE: CheckinSchedule = { opens: { weekday: 7, hour: 18 }, deadline: { weekday: 1, hour: 12 } };

export interface ReportingPeriod {
  start: string; // Monday
  end: string; // Sunday
}

/** Monday of the week containing isoDate. */
export function weekStart(isoDate: string): string {
  return addDays(isoDate, 1 - isoWeekday(isoDate));
}

export function weekOf(isoDate: string): ReportingPeriod {
  const start = weekStart(isoDate);
  return { start, end: addDays(start, 6) };
}

/** The previous full Monday–Sunday week relative to `today`. */
export function previousWeek(today: string = todayISO()): ReportingPeriod {
  return weekOf(addDays(weekStart(today), -7));
}

/** Local date and hour the check-in for `period` opens. */
export function opensFor(period: ReportingPeriod, opens: CheckinTime): { date: string; hour: number } {
  return { date: addDays(period.start, opens.weekday - 1), hour: opens.hour };
}

/** Local date and hour the check-in for `period` is due. */
export function deadlineFor(period: ReportingPeriod, deadline: CheckinTime): { date: string; hour: number } {
  return { date: addDays(period.end, deadline.weekday), hour: deadline.hour };
}

/** Wall clock in Belgrade as "YYYY-MM-DDTHH:MM", so moments compare as strings and DST is handled by Intl. */
export function belgradeStamp(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

const stamp = (d: { date: string; hour: number }) => `${d.date}T${String(d.hour).padStart(2, "0")}:00`;

export function currentHourBelgrade(now: Date = new Date()): number {
  return Number(belgradeStamp(now).slice(11, 13));
}

export interface CheckinWindow {
  /** The week the client reports on right now. */
  period: ReportingPeriod;
  opensAt: { date: string; hour: number };
  deadline: { date: string; hour: number };
  /** Past the deadline. The check-in can still be sent until the next one opens. */
  overdue: boolean;
  /** When the following check-in opens. */
  nextOpensAt: { date: string; hour: number };
}

/**
 * The check-in that is open at `now`.
 * From Sunday 18.00 the week that is ending is reported on. Before that, the week before it,
 * which turns overdue at Monday 12.00 and stays open (late) until the next one opens.
 */
export function checkinWindow(schedule: CheckinSchedule = DEFAULT_SCHEDULE, now: Date = new Date()): CheckinWindow {
  const nowStamp = belgradeStamp(now);
  const thisWeek = weekOf(nowStamp.slice(0, 10));
  const period = nowStamp >= stamp(opensFor(thisWeek, schedule.opens)) ? thisWeek : weekOf(addDays(thisWeek.start, -7));
  const deadline = deadlineFor(period, schedule.deadline);
  return {
    period,
    opensAt: opensFor(period, schedule.opens),
    deadline,
    overdue: nowStamp >= stamp(deadline),
    nextOpensAt: opensFor(weekOf(addDays(period.start, 7)), schedule.opens),
  };
}

/** Whether `now` is past the deadline of `period`. */
export function isPastDeadline(period: ReportingPeriod, deadline: CheckinTime, now: Date = new Date()): boolean {
  return belgradeStamp(now) >= stamp(deadlineFor(period, deadline));
}

/** n reporting periods ending with `first`, newest first. */
export function lastPeriods(n: number, first: ReportingPeriod): ReportingPeriod[] {
  return Array.from({ length: n }, (_, i) => weekOf(addDays(first.start, -7 * i)));
}
