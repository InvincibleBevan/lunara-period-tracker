import { useEffect, useMemo, useRef } from "react";

import { useCycleData } from "@/lib/cycle-data";
import { syncCycleReminders } from "@/lib/cycle-reminders";

export function ReminderSync() {
  const { data, ready } = useCycleData();
  const reminderSignature = useMemo(() => JSON.stringify({
    cycles: data.cycles.map(({ startDate, endDate }) => [startDate, endDate]).sort((a, b) => a[0].localeCompare(b[0])),
    cycleLength: data.profile.cycleLength,
    periodDuration: data.profile.periodDuration,
    preferences: data.profile.reminderPreferences,
  }), [data.cycles, data.profile.cycleLength, data.profile.periodDuration, data.profile.reminderPreferences]);
  const lastSyncedSignature = useRef("");

  useEffect(() => {
    if (!ready || lastSyncedSignature.current === reminderSignature) return;
    lastSyncedSignature.current = reminderSignature;
    void syncCycleReminders(data).catch(() => undefined);
  }, [data, ready, reminderSignature]);

  return null;
}
