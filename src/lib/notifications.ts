import {
  isPermissionGranted as tauriIsPermissionGranted,
  requestPermission as tauriRequestPermission,
  sendNotification,
  createChannel,
  pending,
  cancel,
  Importance,
  Visibility,
  Schedule,
} from "@tauri-apps/plugin-notification";
import type { WeeklySchedule } from "./calendar-export-utils";

export interface ScheduleEntry {
  day?: string;
  startTime: string;
  endTime?: string;
  courseCode: string;
  courseTitle?: string;
  courseType?: string;
  slot?: string;
  venue?: string;
  faculty?: string;
}

export interface NotificationSettings {
  enabled: boolean;
  classRemindersEnabled: boolean;
  classReminderLeadMins: number; // 5, 10, or 15
  downloadAlertsEnabled: boolean;
}

const SETTINGS_KEY = "deskly::settings::notifications";
export const NOTIFICATIONS_SETTINGS_EVENT = "deskly::notifications-settings-changed";
export const CLASS_REMINDER_CHANNEL_ID = "class_reminders";

// Deterministic ID range reserved for scheduled class reminders
const CLASS_REMINDER_ID_MIN = 100_000;
const CLASS_REMINDER_ID_MAX = 199_999;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  classRemindersEnabled: true,
  classReminderLeadMins: 10,
  downloadAlertsEnabled: true,
};

/**
 * Parses either 12-hour ("08:00 AM", "2:30 PM") or 24-hour ("08:00", "14:30")
 * time strings into minutes from midnight. Returns null if invalid.
 */
export function parseTimeToMinutes(timeStr: string): number | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim().toUpperCase();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const modifier = match[3];

  if (Number.isNaN(hours) || Number.isNaN(mins) || mins < 0 || mins > 59) {
    return null;
  }

  if (modifier) {
    if (hours < 1 || hours > 12) return null;
    if (modifier === "PM" && hours !== 12) hours += 12;
    if (modifier === "AM" && hours === 12) hours = 0;
  } else {
    if (hours < 0 || hours > 23) return null;
  }

  return hours * 60 + mins;
}

/**
 * Detects whether the app is running on a mobile OS (Android / iOS)
 * where native scheduled notifications and channels are supported.
 */
export function isMobilePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * Retrieves persisted notification preferences from localStorage.
 */
export function getNotificationSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

/**
 * Persists updated notification preferences to localStorage and notifies listeners.
 */
export function saveNotificationSettings(
  partial: Partial<NotificationSettings>
): NotificationSettings {
  const current = getNotificationSettings();
  const updated: NotificationSettings = { ...current, ...partial };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(NOTIFICATIONS_SETTINGS_EVENT, { detail: updated })
      );
    }
  } catch (err) {
    console.error("Failed to save notification settings:", err);
  }
  return updated;
}

/**
 * Checks if native OS notification permission has been granted.
 */
export async function isPermissionGranted(): Promise<boolean> {
  try {
    return await tauriIsPermissionGranted();
  } catch (err) {
    console.warn("Failed to check notification permission:", err);
    return false;
  }
}

/**
 * Prompts the user for native OS notification permission.
 */
export async function requestPermission(): Promise<boolean> {
  try {
    const status = await tauriRequestPermission();
    return status === "granted";
  } catch (err) {
    console.error("Failed to request notification permission:", err);
    return false;
  }
}

let channelReady = false;

/**
 * Ensures the Android notification channel for class reminders exists.
 * Safely no-ops on desktop platforms.
 */
export async function ensureClassReminderChannel(): Promise<void> {
  if (channelReady || !isMobilePlatform()) return;
  try {
    await createChannel({
      id: CLASS_REMINDER_CHANNEL_ID,
      name: "Class Reminders",
      description: "Upcoming class alerts from your timetable",
      importance: Importance.High,
      visibility: Visibility.Public,
      vibration: true,
    });
    channelReady = true;
  } catch {
    // Channel API is Android-only; ignore on unsupported platforms
  }
}

/**
 * Builds clean, minimal notification copy for a class reminder.
 */
export function formatClassNotification(
  entry: ScheduleEntry,
  minutesRemaining: number
): { title: string; body: string } {
  const title = entry.courseTitle?.trim() || entry.courseCode;
  const timing =
    minutesRemaining <= 0
      ? "Starting now"
      : `In ${minutesRemaining} min`;
  const venue = entry.venue?.trim();
  const time = entry.startTime?.trim();

  const parts = [timing, venue, time].filter(Boolean);
  return {
    title,
    body: parts.join(" · "),
  };
}

/**
 * Dispatches a native OS notification if master enabled flag is on and permissions granted.
 * Does NOT prompt for permission by default so background tasks never spam OS dialogs.
 */
export async function showNotification(
  title: string,
  body: string,
  options?: { promptForPermission?: boolean; channelId?: string }
): Promise<boolean> {
  const settings = getNotificationSettings();
  if (!settings.enabled) {
    return false;
  }

  try {
    let granted = await isPermissionGranted();
    if (!granted && options?.promptForPermission) {
      granted = await requestPermission();
    }

    if (granted) {
      if (options?.channelId === CLASS_REMINDER_CHANNEL_ID) {
        await ensureClassReminderChannel();
      }
      sendNotification({
        title,
        body,
        autoCancel: true,
        ...(options?.channelId && isMobilePlatform()
          ? { channelId: options.channelId }
          : {}),
      });
      return true;
    } else {
      console.warn("Notification permission not granted. Message suppressed:", title);
      return false;
    }
  } catch (err) {
    console.error("Failed to show native notification:", err);
    return false;
  }
}

/**
 * Fires a notification when a file download completes successfully.
 */
export async function notifyDownloadCompleted(
  label: string,
  filename: string
): Promise<boolean> {
  const settings = getNotificationSettings();
  if (!settings.enabled || !settings.downloadAlertsEnabled) {
    return false;
  }

  return await showNotification(
    "Download Complete",
    `${label} (${filename}) saved.`
  );
}

/**
 * Fires a notification when a file download encounters an error.
 */
export async function notifyDownloadFailed(
  label: string,
  error: string
): Promise<boolean> {
  const settings = getNotificationSettings();
  if (!settings.enabled || !settings.downloadAlertsEnabled) {
    return false;
  }

  return await showNotification(
    "Download Failed",
    `Could not save ${label}: ${error}`
  );
}

/**
 * Fires an upcoming class reminder notification with clean, minimal copy.
 */
export async function notifyUpcomingClass(
  entry: ScheduleEntry,
  minutesRemaining: number
): Promise<boolean> {
  const settings = getNotificationSettings();
  if (!settings.enabled || !settings.classRemindersEnabled) {
    return false;
  }

  const { title, body } = formatClassNotification(entry, minutesRemaining);
  return await showNotification(title, body, {
    channelId: CLASS_REMINDER_CHANNEL_ID,
  });
}

// Weekday mapping for Tauri ScheduleInterval: 1 = Sunday ... 7 = Saturday
const SCHEDULE_WEEKDAYS: Array<{ key: keyof WeeklySchedule; weekday: number }> = [
  { key: "sunday", weekday: 1 },
  { key: "monday", weekday: 2 },
  { key: "tuesday", weekday: 3 },
  { key: "wednesday", weekday: 4 },
  { key: "thursday", weekday: 5 },
  { key: "friday", weekday: 6 },
  { key: "saturday", weekday: 7 },
];

/**
 * Cancels all previously scheduled class reminder notifications.
 */
export async function cancelScheduledClassReminders(): Promise<void> {
  if (!isMobilePlatform()) return;
  try {
    const items = await pending();
    const reminderIds = items
      .map((item) => item.id)
      .filter((id) => id >= CLASS_REMINDER_ID_MIN && id <= CLASS_REMINDER_ID_MAX);
    if (reminderIds.length > 0) {
      await cancel(reminderIds);
    }
  } catch (err) {
    console.warn("Failed to cancel scheduled class reminders:", err);
  }
}

/**
 * Syncs native OS weekly repeating notifications for every class in the timetable
 * on mobile platforms so reminders still fire when the app is backgrounded or closed.
 * Returns true if native scheduling succeeded; false if caller should fall back to foreground polling.
 */
export async function syncScheduledClassReminders(
  timetable: WeeklySchedule | null,
  settings: NotificationSettings = getNotificationSettings()
): Promise<boolean> {
  if (!isMobilePlatform()) return false;

  try {
    await cancelScheduledClassReminders();

    if (!settings.enabled || !settings.classRemindersEnabled || !timetable) {
      return true;
    }

    const granted = await isPermissionGranted();
    if (!granted) {
      return false;
    }

    await ensureClassReminderChannel();

    const leadMinutes = settings.classReminderLeadMins || 10;
    let nextId = CLASS_REMINDER_ID_MIN;

    for (const { key, weekday } of SCHEDULE_WEEKDAYS) {
      const classes = timetable[key];
      if (!Array.isArray(classes) || classes.length === 0) continue;

      for (const entry of classes) {
        if (!entry.startTime || !entry.courseCode) continue;
        const startMins = parseTimeToMinutes(entry.startTime);
        if (startMins === null) continue;

        let triggerMins = startMins - leadMinutes;
        let triggerWeekday = weekday;
        if (triggerMins < 0) {
          triggerMins += 24 * 60;
          triggerWeekday = weekday === 1 ? 7 : weekday - 1;
        }

        const hour = Math.floor(triggerMins / 60);
        const minute = triggerMins % 60;
        const { title, body } = formatClassNotification(entry, leadMinutes);

        if (nextId > CLASS_REMINDER_ID_MAX) break;

        sendNotification({
          id: nextId++,
          channelId: CLASS_REMINDER_CHANNEL_ID,
          title,
          body,
          autoCancel: true,
          schedule: Schedule.interval(
            {
              weekday: triggerWeekday,
              hour,
              minute,
            },
            true
          ),
        });
      }
    }

    return true;
  } catch (err) {
    console.warn("Native class reminder scheduling unavailable, using foreground fallback:", err);
    return false;
  }
}

/**
 * Dispatches a clean test class notification to verify OS integration.
 */
export async function sendTestNotification(): Promise<boolean> {
  try {
    let granted = await isPermissionGranted();
    if (!granted) {
      granted = await requestPermission();
    }

    if (granted) {
      await ensureClassReminderChannel();
      const lead = getNotificationSettings().classReminderLeadMins || 10;
      sendNotification({
        title: "Software Engineering",
        body: `In ${lead} min · AB3-405 · 08:00 AM`,
        autoCancel: true,
        ...(isMobilePlatform() ? { channelId: CLASS_REMINDER_CHANNEL_ID } : {}),
      });
      return true;
    }
    return false;
  } catch (err) {
    console.error("Failed to send test notification:", err);
    return false;
  }
}
