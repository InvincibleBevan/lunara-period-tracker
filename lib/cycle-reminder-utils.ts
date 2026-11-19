import type { CycleData } from "@/lib/cycle-types";
import { addDays, dateToIso } from "./cycle-utils";

export const REMINDER_LOOKAHEAD_DAYS = 120;

export type CycleReminderKind = "period" | "ovulation" | "lowerChance";
export type CycleReminderEvent = { kind: CycleReminderKind; date: Date };

export function buildCycleReminderEvents(
  data: CycleData,
  reference = new Date(),
  lookaheadDays = REMINDER_LOOKAHEAD_DAYS,
): CycleReminderEvent[] {
  const today = dateToIso(reference);
  const horizon = dateToIso(addDays(today, lookaheadDays));
  const anchor = data.cycles
    .filter((cycle) => cycle.startDate <= today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  if (!anchor) return [];

  const preferences = data.profile.reminderPreferences;
  const cycleLength = Math.max(21, Math.min(45, data.profile.cycleLength));
  const periodDuration = Math.max(2, Math.min(10, data.profile.periodDuration));
  const ovulationDay = Math.max(periodDuration + 1, cycleLength - 14);
  const eventMap = new Map<string, CycleReminderEvent>();
  const addEvent = (kind: CycleReminderKind, date: Date) => {
    const iso = dateToIso(date);
    if (iso <= today || iso > horizon) return;
    eventMap.set(`${kind}:${iso}`, { kind, date });
  };

  for (let cycleIndex = 0; ; cycleIndex += 1) {
    const cycleStart = addDays(anchor.startDate, cycleIndex * cycleLength);
    if (dateToIso(cycleStart) > horizon) break;

    if (preferences.period) addEvent("period", cycleStart);
    if (preferences.ovulation) addEvent("ovulation", addDays(cycleStart, ovulationDay - 1));

    if (preferences.lowerChance) {
      let previousWasLowerChance = false;
      for (let offset = 0; offset < cycleLength; offset += 1) {
        const isPeriodDay = offset < periodDuration;
        const isFertileDay = offset >= ovulationDay - 6 && offset <= ovulationDay;
        const isLowerChanceDay = !isPeriodDay && !isFertileDay;
        if (isLowerChanceDay && !previousWasLowerChance) {
          addEvent("lowerChance", addDays(cycleStart, offset));
        }
        previousWasLowerChance = isLowerChanceDay;
      }
    }
  }

  return [...eventMap.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
}
