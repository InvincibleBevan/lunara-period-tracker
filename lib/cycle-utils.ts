import type { CycleData, CyclePhase, DayStatus, PeriodCycle } from "@/lib/cycle-types";

export const DAY_MS = 24 * 60 * 60 * 1000;

export function atNoon(value: Date | string) {
  const date = typeof value === "string" ? new Date(`${value}T12:00:00`) : new Date(value);
  date.setHours(12, 0, 0, 0);
  return date;
}

export function dateToIso(value: Date) {
  const date = atNoon(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(value: Date | string, days: number) {
  const date = atNoon(value);
  date.setDate(date.getDate() + days);
  return date;
}

export function daysBetween(from: Date | string, to: Date | string) {
  return Math.round((atNoon(to).getTime() - atNoon(from).getTime()) / DAY_MS);
}

export function isBetween(date: Date | string, start: Date | string, end: Date | string) {
  const current = atNoon(date).getTime();
  return current >= atNoon(start).getTime() && current <= atNoon(end).getTime();
}

export function formatShortDate(value: Date | string) {
  return atNoon(value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatLongDate(value: Date | string) {
  return atNoon(value).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

export function formatMonth(value: Date) {
  return value.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function latestCycle(cycles: PeriodCycle[]) {
  return [...cycles].sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
}

function latestCycleOnOrBefore(cycles: PeriodCycle[], value: Date | string) {
  const date = typeof value === "string" ? value : dateToIso(value);
  return cycles
    .filter((cycle) => cycle.startDate <= date)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
}

export function getCycleMetrics(data: CycleData, reference = new Date()) {
  const referenceDate = atNoon(reference);
  const currentCycle = latestCycleOnOrBefore(data.cycles, referenceDate);
  const cycleLength = data.profile.cycleLength;
  const periodDuration = data.profile.periodDuration;
  const start = atNoon(currentCycle?.startDate ?? referenceDate);
  const day = currentCycle ? Math.max(1, daysBetween(start, referenceDate) + 1) : 0;
  const nextPeriod = addDays(start, cycleLength);
  const daysUntilPeriod = currentCycle ? Math.max(0, daysBetween(referenceDate, nextPeriod)) : cycleLength;
  const ovulationDay = Math.max(periodDuration + 1, cycleLength - 14);
  const ovulation = addDays(start, ovulationDay - 1);
  const fertileStart = addDays(ovulation, -5);
  const fertileEnd = addDays(ovulation, 1);

  let phase: CyclePhase = "Luteal";
  if (currentCycle && day <= periodDuration) phase = "Menstrual";
  else if (currentCycle && day < ovulationDay) phase = "Follicular";
  else if (currentCycle && day === ovulationDay) phase = "Ovulation";

  return { hasCycle: Boolean(currentCycle), currentCycle, start, day, phase, nextPeriod, daysUntilPeriod, ovulation, fertileStart, fertileEnd };
}

export function getDayStatus(data: CycleData, value: Date): DayStatus {
  const iso = dateToIso(value);
  const recorded = data.cycles.find((cycle) => isBetween(iso, cycle.startDate, cycle.endDate));
  if (recorded) return "recorded";

  const latest = latestCycleOnOrBefore(data.cycles, iso);
  if (!latest) return "none";
  const offset = daysBetween(latest.startDate, value);
  const cycleIndex = Math.floor(offset / data.profile.cycleLength);
  const projectedStart = addDays(latest.startDate, cycleIndex * data.profile.cycleLength);
  const projectedEnd = addDays(projectedStart, data.profile.periodDuration - 1);
  if (isBetween(value, projectedStart, projectedEnd)) return "predicted";

  const ovulationDay = Math.max(data.profile.periodDuration + 1, data.profile.cycleLength - 14);
  const ovulation = addDays(projectedStart, ovulationDay - 1);
  if (dateToIso(value) === dateToIso(ovulation)) return "ovulation";
  if (isBetween(value, addDays(ovulation, -5), addDays(ovulation, 1))) return "fertile";
  if (isBetween(value, projectedStart, addDays(projectedStart, data.profile.cycleLength - 1))) return "lowerChance";
  return "none";
}

export function cycleLengths(data: CycleData) {
  const dates = [...data.cycles].map((cycle) => cycle.startDate).sort();
  return dates.slice(1).map((date, index) => daysBetween(dates[index], date));
}

export function averageCycleLength(data: CycleData) {
  const gaps = cycleLengths(data);
  if (!gaps.length) return data.profile.cycleLength;
  return Math.round(gaps.reduce((total, gap) => total + gap, 0) / gaps.length);
}

export function averagePeriodDuration(data: CycleData) {
  if (!data.cycles.length) return data.profile.periodDuration;
  const totals = data.cycles.map((cycle) => daysBetween(cycle.startDate, cycle.endDate) + 1);
  return Math.round(totals.reduce((total, value) => total + value, 0) / totals.length);
}

export function topSymptom(data: CycleData) {
  const counts = Object.values(data.logs).flatMap((log) => log.symptoms).reduce<Record<string, number>>((all, symptom) => {
    all[symptom] = (all[symptom] ?? 0) + 1;
    return all;
  }, {});
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "No patterns yet";
}
