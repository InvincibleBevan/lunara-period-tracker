export type FlowLevel = "None" | "Spotting" | "Light" | "Medium" | "Heavy";

export type DailyLog = {
  date: string;
  flow: FlowLevel;
  symptoms: string[];
  mood: number;
  pain: number;
  energy: number;
  sleep: number;
  sexualActivity: boolean;
  note: string;
};

export type PeriodCycle = {
  id: string;
  startDate: string;
  endDate: string;
};

export type ReminderPreferences = {
  period: boolean;
  ovulation: boolean;
  lowerChance: boolean;
  daily: boolean;
};

export type CycleProfile = {
  firstName: string;
  cycleLength: number;
  periodDuration: number;
  goals: string[];
  reminderPreferences: ReminderPreferences;
  discreetMode: boolean;
  onboarded: boolean;
};

export type CycleData = {
  profile: CycleProfile;
  cycles: PeriodCycle[];
  logs: Record<string, DailyLog>;
};

export type CyclePhase = "Menstrual" | "Follicular" | "Ovulation" | "Luteal";
export type DayStatus = "recorded" | "predicted" | "fertile" | "ovulation" | "lowerChance" | "none";
