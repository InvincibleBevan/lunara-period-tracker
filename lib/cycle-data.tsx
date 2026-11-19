import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

import type { CycleData, CycleProfile, DailyLog, PeriodCycle } from "@/lib/cycle-types";
import { addDays, dateToIso } from "@/lib/cycle-utils";

const STORAGE_KEY = "lunara.private.cycle.data.v2";
const LEGACY_STORAGE_KEY = "lunara.private.cycle.data.v1";

type CycleContextValue = {
  data: CycleData;
  ready: boolean;
  updateProfile: (patch: Partial<CycleProfile>) => void;
  saveLog: (date: string, patch: Partial<DailyLog>) => void;
  updateCycle: (id: string, patch: Partial<PeriodCycle>) => void;
  addPeriod: (startDate: string, duration?: number) => void;
  replaceData: (data: CycleData) => void;
  clearLocalData: () => Promise<void>;
};

const CycleContext = createContext<CycleContextValue | null>(null);

function makeEmptyData(): CycleData {
  return {
    profile: {
      firstName: "",
      cycleLength: 28,
      periodDuration: 5,
      goals: [],
      reminderPreferences: { period: false, ovulation: false, lowerChance: false, daily: false },
      discreetMode: false,
      onboarded: false,
    },
    cycles: [],
    logs: {},
  };
}

function normalizeCycleData(value: unknown): CycleData {
  const defaults = makeEmptyData();
  if (!value || typeof value !== "object") return defaults;
  const saved = value as Partial<CycleData>;
  const savedProfile = saved.profile ?? defaults.profile;
  const oldPreferences = savedProfile.reminderPreferences as (Partial<CycleProfile["reminderPreferences"]> & { fertile?: boolean }) | undefined;

  return {
    ...defaults,
    ...saved,
    profile: {
      ...defaults.profile,
      ...savedProfile,
      reminderPreferences: {
        period: typeof oldPreferences?.period === "boolean" ? oldPreferences.period : false,
        ovulation: typeof oldPreferences?.ovulation === "boolean" ? oldPreferences.ovulation : Boolean(oldPreferences?.fertile),
        lowerChance: typeof oldPreferences?.lowerChance === "boolean" ? oldPreferences.lowerChance : false,
        daily: typeof oldPreferences?.daily === "boolean" ? oldPreferences.daily : false,
      },
    },
    cycles: Array.isArray(saved.cycles) ? saved.cycles : defaults.cycles,
    logs: saved.logs && typeof saved.logs === "object" ? saved.logs : defaults.logs,
  };
}

export function CycleProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<CycleData>(makeEmptyData);
  const [ready, setReady] = useState(false);
  const skipNextPersist = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved) setData(normalizeCycleData(JSON.parse(saved)));
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (skipNextPersist.current) {
      skipNextPersist.current = false;
      return;
    }
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => undefined);
  }, [data, ready]);

  const value = useMemo<CycleContextValue>(() => ({
    data,
    ready,
    updateProfile: (patch) => setData((current) => ({ ...current, profile: { ...current.profile, ...patch } })),
    saveLog: (date, patch) => setData((current) => {
      const existing = current.logs[date] ?? {
        date,
        flow: "None",
        symptoms: [],
        mood: 3,
        pain: 1,
        energy: 3,
        sleep: 7,
        sexualActivity: false,
        note: "",
      };
      return { ...current, logs: { ...current.logs, [date]: { ...existing, ...patch, date } } };
    }),
    updateCycle: (id, patch) => setData((current) => {
      if (patch.startDate && patch.startDate > dateToIso(new Date())) return current;
      return {
        ...current,
        cycles: current.cycles.map((cycle) => cycle.id === id ? { ...cycle, ...patch } : cycle),
      };
    }),
    addPeriod: (startDate, duration) => setData((current) => {
      if (startDate > dateToIso(new Date())) return current;
      const length = duration ?? current.profile.periodDuration;
      const next: PeriodCycle = {
        id: `cycle-${Date.now()}`,
        startDate,
        endDate: dateToIso(addDays(startDate, length - 1)),
      };
      return { ...current, cycles: [next, ...current.cycles] };
    }),
    replaceData: (replacement) => setData(normalizeCycleData(replacement)),
    clearLocalData: async () => {
      skipNextPersist.current = true;
      await AsyncStorage.multiRemove([STORAGE_KEY, LEGACY_STORAGE_KEY]);
      setData(makeEmptyData());
    },
  }), [data, ready]);

  return <CycleContext.Provider value={value}>{children}</CycleContext.Provider>;
}

export function useCycleData() {
  const context = useContext(CycleContext);
  if (!context) throw new Error("useCycleData must be used inside CycleProvider");
  return context;
}
