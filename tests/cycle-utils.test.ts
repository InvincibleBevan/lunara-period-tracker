import { describe, expect, it } from "vitest";

import type { CycleData } from "../lib/cycle-types";
import { getCycleMetrics, getDayStatus } from "../lib/cycle-utils";

const reference = new Date("2026-11-18T12:00:00");

function makeData(cycles: CycleData["cycles"]): CycleData {
  return {
    profile: {
      firstName: "",
      cycleLength: 28,
      periodDuration: 5,
      goals: [],
      reminderPreferences: { period: true, ovulation: false, lowerChance: false, daily: false },
      discreetMode: false,
      onboarded: true,
    },
    cycles,
    logs: {},
  };
}

describe("cycle forecast and calendar estimates", () => {
  it("anchors the next period to the latest period on or before today, not a future-dated entry", () => {
    const data = makeData([
      { id: "today", startDate: "2026-11-18", endDate: "2026-11-22" },
      { id: "future", startDate: "2026-12-15", endDate: "2026-12-19" },
    ]);

    const metrics = getCycleMetrics(data, reference);

    expect(metrics.currentCycle?.id).toBe("today");
    expect(metrics.day).toBe(1);
    expect(metrics.nextPeriod.toISOString().slice(0, 10)).toBe("2026-12-16");
    expect(metrics.daysUntilPeriod).toBe(28);
  });

  it("does not claim a current cycle when all stored period starts are in the future", () => {
    const data = makeData([{ id: "future", startDate: "2026-12-15", endDate: "2026-12-19" }]);
    expect(getCycleMetrics(data, reference).hasCycle).toBe(false);
  });

  it("marks lower-chance days before the estimated fertile window and keeps fertile/ovulation days distinct", () => {
    const data = makeData([{ id: "current", startDate: "2026-11-18", endDate: "2026-11-22" }]);

    expect(getDayStatus(data, new Date("2026-11-24T12:00:00"))).toBe("lowerChance");
    expect(getDayStatus(data, new Date("2026-11-26T12:00:00"))).toBe("fertile");
    expect(getDayStatus(data, new Date("2026-12-01T12:00:00"))).toBe("ovulation");
    expect(getDayStatus(data, new Date("2026-12-16T12:00:00"))).toBe("predicted");
  });
});
