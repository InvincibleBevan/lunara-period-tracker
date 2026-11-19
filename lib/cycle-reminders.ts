import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import type { CycleData } from "@/lib/cycle-types";
import { buildCycleReminderEvents } from "@/lib/cycle-reminder-utils";

const CHANNEL_ID = "lunara-cycle-reminders";
const REMINDER_SOURCE = "lunara-cycle-reminder";
let reconciliationQueue: Promise<void> = Promise.resolve();

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function prepareAndroidChannel() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Lunara reminders",
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 180, 120, 180],
    lightColor: "#7A365D",
  });
}

export async function requestCycleReminderPermission() {
  if (Platform.OS === "web") return false;

  try {
    await prepareAndroidChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted || current.status === "granted") return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted || requested.status === "granted";
  } catch {
    return false;
  }
}

export function syncCycleReminders(data: CycleData): Promise<void> {
  if (Platform.OS === "web") return Promise.resolve();
  const next = reconciliationQueue.catch(() => undefined).then(() => reconcileCycleReminders(data));
  reconciliationQueue = next;
  return next;
}

async function reconcileCycleReminders(data: CycleData) {

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => request.content.data?.source === REMINDER_SOURCE)
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)),
  );

  const preferences = data.profile.reminderPreferences;
  if (!preferences.period && !preferences.ovulation && !preferences.lowerChance) return;

  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.status !== "granted") return;
  await prepareAndroidChannel();

  const events = buildCycleReminderEvents(data);
  for (const event of events) {
    const triggerDate = new Date(
      event.date.getFullYear(),
      event.date.getMonth(),
      event.date.getDate(),
      9,
      0,
      0,
      0,
    );
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Lunara",
        body: "A private reminder is ready.",
        data: { source: REMINDER_SOURCE, kind: event.kind },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
      },
    });
  }
}
