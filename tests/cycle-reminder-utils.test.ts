import { describe, expect, it } from "vitest";

import type { CycleData, ReminderPreferences } from "../lib/cycle-types";
import { buildCycleReminderEvents } from "../lib/cycle-reminder-utils";
import { dateToIso } from "../lib/cycle-utils";

const reference = new Date("2026-01-01T12:00:00");

function makeData(preferences: ReminderPreferences, cycles: CycleData["cycles"] = [
  { id: "current", startDate: "2025-12-30", endDate: "2026-01-03" },
]): CycleData {
  return {
    profile: {
      firstName: "",
      cycleLength: 28,
      periodDuration: 5,
      goals: [],
      reminderPreferences: preferences,
      discreetMode: false,
      onboarded: true,
    },
    cycles,
    logs: {},
  };
}

const allEnabled: ReminderPreferences = { period: true, ovulation: true, lowerChance: true, daily: false };

describe("private cycle reminder forecasts", () => {
  it("anchors dates to the latest recorded start on or before today", () => {
    const data = makeData(allEnabled, [
      { id: "current", startDate: "2025-12-30", endDate: "2026-01-03" },
      { id: "future", startDate: "2026-01-20", endDate: "2026-01-24" },
    ]);
    const events = buildCycleReminderEvents(data, reference, 40);
    const keys = events.map(({ kind, date }) => `${kind}:${dateToIso(date)}`);

    expect(keys).toContain("lowerChance:2026-01-04");
    expect(keys).toContain("ovulation:2026-01-12");
    expect(keys).toContain("lowerChance:2026-01-14");
    expect(keys).toContain("period:2026-01-27");
    expect(keys).not.toContain("period:2026-01-20");
    expect(keys.every((key) => key.split(":")[1] > "2026-01-01")).toBe(true);
  });

  it("schedules only the categories the user selected", () => {
    const preferences: ReminderPreferences = { period: false, ovulation: true, lowerChance: false, daily: false };
    const events = buildCycleReminderEvents(makeData(preferences), reference, 40);
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event.kind === "ovulation")).toBe(true);
  });

  it("does not forecast reminders until a period start has been recorded", () => {
    expect(buildCycleReminderEvents(makeData(allEnabled, []), reference)).toEqual([]);
  });
});
