import { useEffect, useRef } from "react";
import {
  getNotificationSettings,
  notifyUpcomingClass,
  parseTimeToMinutes,
  syncScheduledClassReminders,
  isMobilePlatform,
  NOTIFICATIONS_SETTINGS_EVENT,
} from "@/lib/notifications";
import type { WeeklySchedule } from "@/lib/calendar-export-utils";

const TIMETABLE_CACHE_KEY = "deskly::cache::timetable";
const NOTIFIED_STORE_KEY = "deskly::notifications::notified";

const DAY_MAP: Record<number, keyof WeeklySchedule> = {
  0: "sunday",
  1: "monday",
  2: "tuesday",
  3: "wednesday",
  4: "thursday",
  5: "friday",
  6: "saturday",
};

/**
 * Returns today's local date string (YYYY-MM-DD) for deduplication partitioning.
 */
function getTodayDateKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function readTimetableCache(): WeeklySchedule | null {
  try {
    const raw = localStorage.getItem(TIMETABLE_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WeeklySchedule;
  } catch (err) {
    console.warn("[useClassReminders] Failed to parse timetable cache:", err);
    return null;
  }
}

function readNotifiedKeys(todayDateKey: string): Set<string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_STORE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as { date?: string; keys?: string[] };
    if (parsed.date !== todayDateKey || !Array.isArray(parsed.keys)) {
      return new Set();
    }
    return new Set(parsed.keys);
  } catch {
    return new Set();
  }
}

function writeNotifiedKeys(todayDateKey: string, keys: Set<string>): void {
  try {
    localStorage.setItem(
      NOTIFIED_STORE_KEY,
      JSON.stringify({ date: todayDateKey, keys: Array.from(keys) })
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Hook that manages class reminder notifications:
 * - On mobile (Android/iOS): schedules native OS repeating alarms so reminders
 *   work even when the app is backgrounded or closed, falling back to foreground
 *   polling if native scheduling is unavailable.
 * - On desktop: evaluates today's class schedule every 30s with persisted daily deduplication.
 */
export function useClassReminders(): void {
  const nativeScheduledRef = useRef<boolean>(false);

  useEffect(() => {
    let cancelled = false;

    async function syncNative(): Promise<void> {
      if (!isMobilePlatform()) return;
      const settings = getNotificationSettings();
      const timetable = readTimetableCache();
      const scheduled = await syncScheduledClassReminders(timetable, settings);
      if (!cancelled) {
        nativeScheduledRef.current = scheduled;
      }
    }

    function evaluateSchedule(): void {
      // If mobile native OS scheduling is active, avoid firing duplicate foreground alerts
      if (isMobilePlatform() && nativeScheduledRef.current) {
        return;
      }

      const settings = getNotificationSettings();
      if (!settings.enabled || !settings.classRemindersEnabled) {
        return;
      }

      const timetable = readTimetableCache();
      if (!timetable) return;

      const now = new Date();
      const dayKey = DAY_MAP[now.getDay()];
      const todayClasses = timetable[dayKey];

      if (!todayClasses || !Array.isArray(todayClasses) || todayClasses.length === 0) {
        return;
      }

      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const todayDateKey = getTodayDateKey();
      const leadMinutes = settings.classReminderLeadMins || 10;
      const notifiedKeys = readNotifiedKeys(todayDateKey);
      let updatedKeys = false;

      for (const entry of todayClasses) {
        if (!entry.startTime || !entry.courseCode) continue;

        const startMinutes = parseTimeToMinutes(entry.startTime);
        if (startMinutes === null) continue;

        const minutesUntilStart = startMinutes - currentMinutes;

        // Fire once within the reminder window (lower bound -1 catches boundary ticks)
        if (minutesUntilStart <= leadMinutes && minutesUntilStart >= -1) {
          const dedupKey = `${todayDateKey}_${entry.courseCode}_${entry.slot || "NOSLOT"}_${entry.startTime}`;

          if (!notifiedKeys.has(dedupKey)) {
            notifiedKeys.add(dedupKey);
            updatedKeys = true;
            const remaining = Math.max(0, minutesUntilStart);
            notifyUpcomingClass(entry, remaining).catch((err) => {
              console.error("[useClassReminders] Failed to dispatch class reminder:", err);
            });
          }
        }
      }

      if (updatedKeys) {
        writeNotifiedKeys(todayDateKey, notifiedKeys);
      }
    }

    const handleSettingsChange = () => {
      syncNative().then(() => {
        if (!cancelled) evaluateSchedule();
      });
    };

    const handleCacheUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string }>).detail;
      if (!detail?.key || detail.key === TIMETABLE_CACHE_KEY) {
        syncNative().then(() => {
          if (!cancelled) evaluateSchedule();
        });
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        evaluateSchedule();
      }
    };

    // Initial sync & evaluation
    syncNative().then(() => {
      if (!cancelled) evaluateSchedule();
    });

    const intervalId = setInterval(evaluateSchedule, 30_000);
    window.addEventListener(NOTIFICATIONS_SETTINGS_EVENT, handleSettingsChange);
    window.addEventListener("deskly::cache-updated", handleCacheUpdate);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener(NOTIFICATIONS_SETTINGS_EVENT, handleSettingsChange);
      window.removeEventListener("deskly::cache-updated", handleCacheUpdate);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);
}
