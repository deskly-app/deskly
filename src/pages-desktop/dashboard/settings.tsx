import { Skeleton } from "@/components/ui/skeleton";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate, Link } from "@/router";
import { openUrl } from "@tauri-apps/plugin-opener";

import { APP_THEMES, AppThemeId, isAppThemeId, useTheme } from "@/components/theme-provider";
import {
  Semester,
  authGetSemester,
  authSetSemester,
  authGetSemesters,
} from "@/lib/tauri-auth";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Calendar,
  LogOut,
  SunMoon,
  ArrowUpCircle,
  Scale,
  ExternalLink,
  Bell,
  BellRing,
  Download,
  CheckCircle2,
  AlertCircle,
  Clock,
  Terminal,
  ChevronRight,
} from "lucide-react";
import { getVersion } from "@tauri-apps/api/app";
import { check } from "@tauri-apps/plugin-updater";
import {
  showNotification,
  getNotificationSettings,
  saveNotificationSettings,
  isPermissionGranted,
  requestPermission,
  sendTestNotification,
  NotificationSettings,
} from "@/lib/notifications";
import { invoke } from "@tauri-apps/api/core";

function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`
        relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent 
        transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2
        focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
        ${checked ? "bg-primary" : "bg-muted"}
      `}
    >
      <span
        className={`
          pointer-events-none inline-block h-4 w-4 rounded-full bg-background shadow-xs ring-0 
          transition duration-200 ease-in-out
          ${checked ? "translate-x-4" : "translate-x-0"}
        `}
      />
    </button>
  );
}

export default function SettingsPage() {
  const { isLoggedIn, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const activeTheme: AppThemeId = isAppThemeId(theme) ? theme : "cobalt";

  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(getNotificationSettings);
  const [hasNotificationPermission, setHasNotificationPermission] = useState<boolean | null>(null);
  const [isTestingNotification, setIsTestingNotification] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const testResultTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [loadingSemesters, setLoadingSemesters] = useState(true);
  const [savingSemester, setSavingSemester] = useState(false);
  const [semesterError, setSemesterError] = useState("");
  const [semesters, setSemesters] = useState<Semester[]>(() => {
    try {
      const cached = localStorage.getItem("deskly::cache::semesters");
      return cached ? JSON.parse(cached) : [];
    } catch { return []; }
  });
  const [selectedSemester, setSelectedSemester] = useState<Semester | null>(() => {
    try {
      const cached = localStorage.getItem("deskly::cache::current_semester");
      return cached ? JSON.parse(cached) : null;
    } catch { return null; }
  });

  // Software Update States
  const [currentVersion, setCurrentVersion] = useState("");
  const [updateStatus, setUpdateStatus] = useState<"idle" | "checking" | "upToDate" | "available" | "downloading" | "finished" | "error">("idle");
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<{ downloaded: number; total?: number; percent?: number } | null>(null);
  const [activeUpdate, setActiveUpdate] = useState<any>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  // "windows", "macos", "appimage", "linux-manual", "unknown"
  const [installFormat, setInstallFormat] = useState<string>("unknown");

  // Load version and detect install format on mount
  useEffect(() => {
    async function loadVersion() {
      try {
        const ver = await getVersion();
        setCurrentVersion(ver);
      } catch (err) {
        console.warn("Failed to get app version:", err);
      }
    }
    async function detectInstallFormat() {
      try {
        const format = await invoke<string>("get_install_format");
        setInstallFormat(format);
      } catch (err) {
        console.warn("Failed to detect install format:", err);
        setInstallFormat("unknown");
      }
    }
    async function checkNotificationPerm() {
      try {
        const granted = await isPermissionGranted();
        setHasNotificationPermission(granted);
      } catch (err) {
        console.warn("Failed to check notification permission:", err);
      }
    }
    loadVersion();
    detectInstallFormat();
    checkNotificationPerm();
  }, []);

  const handleUpdateCheck = async () => {
    setUpdateStatus("checking");
    setUpdateError(null);
    try {
      const update = await check();
      if (!update) {
        setUpdateStatus("upToDate");
        return;
      }
      setLatestVersion(update.version);
      setActiveUpdate(update);
      setUpdateStatus("available");
    } catch (err) {
      console.error("Failed to check for updates:", err);
      setUpdateError(err instanceof Error ? err.message : String(err));
      setUpdateStatus("error");
    }
  };

  const handleInstallUpdate = async () => {
    if (!activeUpdate) return;
    setUpdateStatus("downloading");
    setDownloadProgress({ downloaded: 0 });

    let downloadedBytes = 0;
    let totalBytes: number | undefined = undefined;

    try {
      await activeUpdate.downloadAndInstall((event: any) => {
        if (event.event === "Started") {
          totalBytes = event.data.contentLength;
          setDownloadProgress({ downloaded: 0, total: totalBytes, percent: 0 });
        } else if (event.event === "Progress") {
          downloadedBytes += event.data.chunkLength;
          const percent = totalBytes ? Math.round((downloadedBytes / totalBytes) * 100) : undefined;
          setDownloadProgress({ downloaded: downloadedBytes, total: totalBytes, percent });
        } else if (event.event === "Finished") {
          setUpdateStatus("finished");
        }
      });

      await showNotification(
        "Update Installed",
        "Update installed successfully. Please restart Deskly to apply changes."
      );
    } catch (err) {
      console.error("Failed to download and install update:", err);
      setUpdateError(err instanceof Error ? err.message : String(err));
      setUpdateStatus("error");
    }
  };

  // Redirect to login if not logged in
  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      navigate("/");
    }
  }, [isLoggedIn, authLoading, navigate]);

  // Load configuration
  useEffect(() => {
    async function loadConfig() {
      try {
        const list = await authGetSemesters();
        if (list && list.length > 0) {
          setSemesters(list);
          localStorage.setItem("deskly::cache::semesters", JSON.stringify(list));
        }

        const active = await authGetSemester();
        if (active) {
          setSelectedSemester(active);
          localStorage.setItem("deskly::cache::current_semester", JSON.stringify(active));
        }
      } catch (err) {
        console.error("Failed to load settings configuration:", err);
        setSemesterError("Couldn’t refresh semesters.");
      } finally {
        setLoadingSemesters(false);
      }
    }
    if (isLoggedIn) {
      loadConfig();
    }
  }, [isLoggedIn]);

  const handleSemesterChange = async (semId: string) => {
    const sem = semesters.find((s) => s.id === semId);
    if (sem) {
      try {
        setSavingSemester(true);
        setSemesterError("");
        if (!await authSetSemester(sem)) throw new Error("Semester change failed");
        setSelectedSemester(sem);
        localStorage.setItem("deskly::cache::current_semester", JSON.stringify(sem));
      } catch (err) {
        console.error("Failed to set semester:", err);
        setSemesterError("Couldn’t change the active semester.");
      } finally {
        setSavingSemester(false);
      }
    }
  };

  const handleToggleMaster = async (enabled: boolean) => {
    const prev = notificationSettings.enabled;
    try {
      if (enabled && !hasNotificationPermission) {
        const granted = await requestPermission();
        setHasNotificationPermission(granted);
        if (!granted) return; // Don't enable if OS denied permission
      }
      const updated = saveNotificationSettings({ enabled });
      setNotificationSettings(updated);
    } catch {
      // Revert toggle to previous state on unexpected failure
      setNotificationSettings((s) => ({ ...s, enabled: prev }));
    }
  };

  const handleToggleClassReminders = (classRemindersEnabled: boolean) => {
    const updated = saveNotificationSettings({ classRemindersEnabled });
    setNotificationSettings(updated);
  };

  const handleChangeLeadMins = (minsStr: string) => {
    const mins = parseInt(minsStr, 10) || 10;
    const updated = saveNotificationSettings({ classReminderLeadMins: mins });
    setNotificationSettings(updated);
  };

  const handleToggleDownloadAlerts = (downloadAlertsEnabled: boolean) => {
    const updated = saveNotificationSettings({ downloadAlertsEnabled });
    setNotificationSettings(updated);
  };

  const handleTestNotification = async () => {
    setIsTestingNotification(true);
    setTestResult(null);
    try {
      const ok = await sendTestNotification();
      const granted = await isPermissionGranted();
      setHasNotificationPermission(granted);
      if (ok) {
        setTestResult("Test notification sent successfully!");
      } else {
        setTestResult("Permission denied or blocked by OS.");
      }
    } catch {
      setTestResult("Failed to send test notification.");
    } finally {
      setIsTestingNotification(false);
      if (testResultTimeoutRef.current) clearTimeout(testResultTimeoutRef.current);
      testResultTimeoutRef.current = setTimeout(() => setTestResult(null), 4000);
    }
  };

  // Cleanup test-result timeout on unmount to prevent state update on unmounted component
  useEffect(() => {
    return () => {
      if (testResultTimeoutRef.current) clearTimeout(testResultTimeoutRef.current);
    };
  }, []);

  const [signingOut, setSigningOut] = useState(false);
  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate("/");
    } catch (err) {
      console.error("Failed to logout:", err);
      setSigningOut(false);
    }
  };

  if (authLoading) {
    return (
      <div className="w-full space-y-8 sm:space-y-10 pb-16" role="status" aria-label="Loading settings" aria-busy="true">
        <div className="pb-6 sm:pb-8 border-b border-border/10 space-y-3">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {[0, 1].map((col) => (
            <div key={col} className="space-y-6">
              {[0, 1].map((card) => (
                <div key={card} className="liquid-glass rounded-2xl p-5 sm:p-6 space-y-5">
                  <Skeleton className="h-3.5 w-28" />
                  <div className="divide-y divide-border/10">
                    {[0, 1].map((row) => (
                      <div key={row} className="py-4 first:pt-2 last:pb-0 flex items-center justify-between gap-4">
                        <div className="space-y-1.5 flex-1">
                          <Skeleton className="h-4 w-36" />
                          <Skeleton className="h-3 w-56" />
                        </div>
                        <Skeleton className="h-9 w-36 rounded-xl shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 sm:space-y-10 pb-16">
      {/* ── Header ── */}
      <header className="pb-6 sm:pb-8 border-b border-border/10">
        <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest text-muted-foreground/35 mb-1.5">
          Configuration
        </p>
        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground leading-none">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground/50 mt-2 sm:mt-3">
          Preferences, active semester, notifications, and system updates.
        </p>
      </header>

      {/* ── Grid: equal 2 columns on desktop ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">

        {/* Left Column: Preferences & Notifications */}
        <div className="space-y-6 min-w-0">

          {/* Preferences */}
          <section className="liquid-glass rounded-2xl p-5 sm:p-6">
            <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest text-muted-foreground/35 pb-3 border-b border-border/10">
              Preferences
            </p>
            <div className="divide-y divide-border/10">
              {/* Theme */}
              <div className="py-5 flex items-center justify-between gap-6 flex-wrap sm:flex-nowrap">
                <div className="flex items-start gap-3.5 min-w-0">
                  <SunMoon className="w-4 h-4 text-muted-foreground/60 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-foreground">Theme</h3>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      Choose the color theme applied across the app.
                    </p>
                  </div>
                </div>
                <Select
                  value={activeTheme}
                  onValueChange={(value) => setTheme(value as AppThemeId)}
                >
                  <SelectTrigger className="w-full sm:w-52 bg-background border-border/50">
                    <SelectValue placeholder="Select theme" />
                  </SelectTrigger>
                  <SelectContent>
                    {APP_THEMES.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Active Semester */}
              <div className="py-5 flex items-center justify-between gap-6 flex-wrap sm:flex-nowrap">
                <div className="flex items-start gap-3.5 min-w-0">
                  <Calendar className="w-4 h-4 text-muted-foreground/60 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-foreground">Active Semester</h3>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      Used across attendance, timetable, marks, and exams.
                    </p>
                  </div>
                </div>
                {loadingSemesters && !semesters.length ? (
                  <Skeleton className="h-9 w-44 rounded-md shrink-0" />
                ) : (
                  <Select
                    value={selectedSemester?.id || ""}
                    onValueChange={handleSemesterChange}
                    disabled={loadingSemesters || savingSemester || semesters.length === 0}
                  >
                    <SelectTrigger className="w-48 h-9 rounded-md bg-transparent hover:bg-muted/20 border-border/30 text-xs focus:ring-1 focus:ring-ring">
                      <SelectValue placeholder="Select Semester" />
                    </SelectTrigger>
                    <SelectContent className="rounded-md border-border bg-popover">
                      {semesters.map((s) => (
                        <SelectItem key={s.id} value={s.id} className="rounded-md text-xs">
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {semesterError && (
                <p role="alert" className="py-2 text-xs text-destructive font-medium">
                  {semesterError}
                </p>
              )}
            </div>
          </section>

          {/* Notifications */}
          <section className="liquid-glass rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 border-b border-border/10">
              <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest text-muted-foreground/35">
                Notifications
              </p>
              <div className="flex items-center gap-1.5">
                {hasNotificationPermission === true && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground/70">
                    <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                    OS Allowed
                  </span>
                )}
                {hasNotificationPermission === false && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Permission Needed
                  </span>
                )}
              </div>
            </div>

            <div className="divide-y divide-border/10">
              {/* Master Toggle */}
              <div className="py-5 flex items-center justify-between gap-6">
                <div className="flex items-start gap-3.5 min-w-0">
                  <Bell className="w-4 h-4 text-muted-foreground/60 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-foreground">Native Notifications</h3>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      System alerts for classes, downloads, and updates.
                    </p>
                  </div>
                </div>
                <ToggleSwitch
                  checked={notificationSettings.enabled}
                  onChange={handleToggleMaster}
                />
              </div>

              {/* Class Reminders */}
              <div className={`py-5 space-y-4 transition-opacity duration-200 ${!notificationSettings.enabled ? "opacity-40 pointer-events-none" : ""}`}>
                <div className="flex items-center justify-between gap-6">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <BellRing className="w-4 h-4 text-muted-foreground/60 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-foreground">Upcoming Class Reminders</h3>
                      <p className="text-xs text-muted-foreground/60 mt-0.5">
                        Alert before classes start with venue and faculty.
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={notificationSettings.classRemindersEnabled}
                    onChange={handleToggleClassReminders}
                    disabled={!notificationSettings.enabled}
                  />
                </div>

                {notificationSettings.classRemindersEnabled && (
                  <div className="pl-7 flex items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Reminder Lead Time</span>
                    </div>
                    <Select
                      value={String(notificationSettings.classReminderLeadMins)}
                      onValueChange={handleChangeLeadMins}
                      disabled={!notificationSettings.enabled}
                    >
                      <SelectTrigger className="w-36 h-8 rounded-md bg-transparent hover:bg-muted/20 border-border/30 text-xs focus:ring-1 focus:ring-ring">
                        <SelectValue placeholder="Lead Time" />
                      </SelectTrigger>
                      <SelectContent className="rounded-md border-border bg-popover">
                        <SelectItem value="5" className="rounded-md text-xs">5 mins before</SelectItem>
                        <SelectItem value="10" className="rounded-md text-xs">10 mins before</SelectItem>
                        <SelectItem value="15" className="rounded-md text-xs">15 mins before</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {/* Download Alerts */}
              <div className={`py-5 flex items-center justify-between gap-6 transition-opacity duration-200 ${!notificationSettings.enabled ? "opacity-40 pointer-events-none" : ""}`}>
                <div className="flex items-start gap-3.5 min-w-0">
                  <Download className="w-4 h-4 text-muted-foreground/60 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-foreground">Download Alerts</h3>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      Notify when syllabus PDFs or calendar files finish saving.
                    </p>
                  </div>
                </div>
                <ToggleSwitch
                  checked={notificationSettings.downloadAlertsEnabled}
                  onChange={handleToggleDownloadAlerts}
                  disabled={!notificationSettings.enabled}
                />
              </div>

              {/* Test Notification */}
              <div className="py-4 flex items-center justify-between gap-6">
                <div>
                  <p className="text-xs text-muted-foreground/70">
                    Verify OS notification delivery and permissions.
                  </p>
                  {testResult && (
                    <p className="text-xs text-foreground mt-1 font-medium">
                      {testResult}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleTestNotification}
                  disabled={isTestingNotification}
                  className="px-3.5 py-1.5 bg-secondary hover:bg-secondary/80 text-secondary-foreground text-xs font-medium rounded-md transition-colors cursor-pointer border border-border/30 shrink-0 disabled:opacity-50"
                >
                  {isTestingNotification ? "Sending..." : "Test Alert"}
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: System & Account */}
        <aside className="lg:pl-12 lg:border-l border-border/10 pt-8 lg:pt-0 border-t lg:border-t-0 space-y-10 min-w-0">

          {/* Software Update */}
          <section className="liquid-glass rounded-2xl p-5 sm:p-6">
            <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest text-muted-foreground/35 pb-3 border-b border-border/10">
              System
            </p>
            <div className="py-4 space-y-3 border-b border-border/10">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <ArrowUpCircle className="w-4 h-4 text-muted-foreground/60 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-foreground">Software Update</h3>
                    <p className="text-xs text-muted-foreground/60 mt-0.5">
                      {updateStatus === "idle" && `Version v${currentVersion || "—"}`}
                      {updateStatus === "checking" && "Checking for updates..."}
                      {updateStatus === "upToDate" && `Up to date (v${currentVersion})`}
                      {updateStatus === "available" && `v${latestVersion} available`}
                      {updateStatus === "downloading" && `Downloading ${downloadProgress?.percent ?? 0}%`}
                      {updateStatus === "finished" && "Installed. Restart to apply."}
                      {updateStatus === "error" && "Update check failed."}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {installFormat === "linux-manual" ? (
                    <button
                      onClick={async () => {
                        try {
                          await openUrl("https://github.com/deskly-app/deskly/releases/latest");
                        } catch (err) {
                          console.error("Failed to open download link:", err);
                        }
                      }}
                      className="px-3 py-1.5 bg-secondary hover:bg-secondary/80 text-secondary-foreground text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors cursor-pointer border border-border/30"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Download
                    </button>
                  ) : (
                    <>
                      {(updateStatus === "idle" || updateStatus === "upToDate" || updateStatus === "error") && (
                        <button
                          onClick={handleUpdateCheck}
                          className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium rounded-md cursor-pointer transition-colors"
                        >
                          Check
                        </button>
                      )}
                      {updateStatus === "checking" && (
                        <button
                          disabled
                          className="px-3 py-1.5 bg-muted text-muted-foreground text-xs font-medium rounded-md"
                        >
                          Checking...
                        </button>
                      )}
                      {updateStatus === "available" && (
                        <button
                          onClick={handleInstallUpdate}
                          className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium rounded-md cursor-pointer transition-colors"
                        >
                          Install
                        </button>
                      )}
                      {updateStatus === "downloading" && (
                        <button
                          disabled
                          className="px-3 py-1.5 bg-muted text-muted-foreground text-xs font-medium rounded-md"
                        >
                          Downloading...
                        </button>
                      )}
                      {updateStatus === "finished" && (
                        <button
                          disabled
                          className="px-3 py-1.5 bg-muted text-muted-foreground text-xs font-medium rounded-md"
                        >
                          Restarting
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {installFormat === "linux-manual" && (
                <p className="pl-7 text-xs text-muted-foreground/60 leading-relaxed">
                  Auto-update supports AppImage, Windows, and macOS. RPM/DEB installs update via GitHub releases.
                </p>
              )}

              {updateStatus === "available" && activeUpdate && activeUpdate.body && (
                <div className="pl-7 pt-1">
                  <div className="p-3 bg-muted/20 border border-border/20 rounded-md text-xs text-muted-foreground max-h-24 overflow-y-auto no-scrollbar">
                    <p className="font-semibold text-foreground mb-1">Release Notes</p>
                    <p className="whitespace-pre-wrap leading-relaxed">{activeUpdate.body}</p>
                  </div>
                </div>
              )}

              {updateStatus === "downloading" && downloadProgress && (
                <div className="pl-7 pt-1 space-y-1.5">
                  <div className="w-full h-1 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${downloadProgress.percent ?? 0}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground font-mono">
                    {downloadProgress.total
                      ? `${(downloadProgress.downloaded / (1024 * 1024)).toFixed(2)} MB / ${(downloadProgress.total / (1024 * 1024)).toFixed(2)} MB`
                      : `${(downloadProgress.downloaded / (1024 * 1024)).toFixed(2)} MB downloaded`}
                  </p>
                </div>
              )}

              {updateStatus === "error" && updateError && (
                <p className="pl-7 text-xs text-destructive leading-relaxed">
                  {updateError}
                </p>
              )}
            </div>
          </section>

          {/* Navigation & Account */}
          <section className="liquid-glass rounded-2xl p-5 sm:p-6">
            <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-widest text-muted-foreground/35 pb-3 border-b border-border/10">
              Account &amp; Tools
            </p>
            <div className="divide-y divide-border/10">
              <Link
                to="/debug"
                className="flex items-center justify-between py-3.5 text-muted-foreground/70 hover:text-foreground transition-colors group"
              >
                <span className="flex items-center gap-3 text-sm font-medium">
                  <Terminal className="w-4 h-4 shrink-0" />
                  Debug Console
                </span>
                <ChevronRight className="w-3.5 h-3.5 opacity-40 group-hover:opacity-80 transition-opacity" />
              </Link>

              <Link
                to="/legal"
                className="flex items-center justify-between py-3.5 text-muted-foreground/70 hover:text-foreground transition-colors group"
              >
                <span className="flex items-center gap-3 text-sm font-medium">
                  <Scale className="w-4 h-4 shrink-0" />
                  Legal &amp; Privacy
                </span>
                <ChevronRight className="w-3.5 h-3.5 opacity-40 group-hover:opacity-80 transition-opacity" />
              </Link>

              <div className="pt-4">
                <button
                  disabled={signingOut}
                  aria-busy={signingOut}
                  onClick={handleLogout}
                  className="w-full py-2.5 px-4 flex items-center justify-center gap-2 rounded-md bg-destructive/10 hover:bg-destructive/15 text-destructive text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {signingOut ? "Signing Out..." : "Sign Out"}
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
