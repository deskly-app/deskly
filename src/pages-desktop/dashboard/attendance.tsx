import { RecordsSkeleton } from "@/components/AcademicRecords";
import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getCurrentAttendance, AttendanceRecord } from "@/lib/attendance";
import { isNetworkError } from "@/lib/utils";
import { ErrorDisplay } from "@/components/error-display";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { OfflineDisplay } from "@/components/offline-display";
import { Link, Outlet, useMatch } from "react-router-dom";
import { useOfflineData } from "@/hooks/use-offline-data";
import {
  UserCheck,
  ArrowUpRight,
  CheckCircle2,
  CalendarDays,
  User,
  BookOpen,
  TrendingUp,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";

function belowTarget(item: AttendanceRecord) {
  return item.totalClasses > 0 && item.attendedClasses * 4 < item.totalClasses * 3;
}

function attendanceHint(item: AttendanceRecord, lab: boolean) {
  const factor = lab ? 2 : 1;
  const unit = (n: number) => (lab ? (n === 1 ? "lab" : "labs") : n === 1 ? "class" : "classes");
  const margin = 4 * item.attendedClasses - 3 * item.totalClasses;
  if (!item.totalClasses) return "No classes held yet";
  if (margin < 0) {
    const need = Math.ceil(-margin / factor);
    return `Attend ${need} more ${unit(need)} to reach 75%`;
  }
  const canMiss = Math.floor(margin / (3 * factor));
  if (canMiss) return `Can miss ${canMiss} ${unit(canMiss)}`;
  const next = Math.ceil((3 * factor - margin) / factor);
  return `Attend ${next} more ${unit(next)} to miss one`;
}

function AttendanceCard({ item }: { item: AttendanceRecord }) {
  const lab = /lab/i.test(item.courseType);
  const type = lab ? "Lab" : /theory/i.test(item.courseType) ? "Theory" : item.courseType;
  const factor = lab ? 2 : 1;
  const total = item.totalClasses / factor;
  const below = belowTarget(item);
  const unit = lab ? (total === 1 ? "lab" : "labs") : total === 1 ? "class" : "classes";
  const Status = below ? ArrowUpRight : CheckCircle2;
  const percentage = Math.round(item.attendancePercentage);
  const statusColor = !total
    ? "var(--muted-foreground)"
    : below
      ? "var(--danger-text)"
      : "var(--success)";
  const statusTextCls = !total
    ? "text-muted-foreground"
    : below
      ? "text-danger-text"
      : "text-success";

  return (
    <Link
      to={`/dashboard/attendance/${item.classId}`}
      state={{ record: item }}
      className="group flex flex-col gap-4 min-w-0 break-words rounded-2xl liquid-glass text-card-foreground hover:ring-1 hover:ring-primary p-4 sm:p-5 text-sm tabular-nums transition-shadow"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5">
        <div className="min-w-0">
          <div className="flex items-center flex-wrap gap-2 text-xs font-medium text-record-sub">
            <strong className="text-record-ink font-bold tracking-wide">{item.courseCode}</strong>
            {item.slot && <span>{item.slot}</span>}
            <span className="px-2 py-0.5 rounded-lg bg-muted text-muted-foreground">{type}</span>
          </div>
          <h2 className="text-balance font-bold text-base leading-snug tracking-tight my-1.5 text-card-foreground">
            {item.courseTitle}
          </h2>
          {item.faculty?.name && (
            <p className="flex items-center gap-1.5 text-xs text-record-sub font-medium">
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{item.faculty.name}</span>
            </p>
          )}
        </div>
        <div className="relative grid place-items-center w-14 h-14 text-sm font-bold tracking-tight shrink-0">
          <svg
            viewBox="0 0 40 40"
            fill="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full -rotate-90"
            strokeWidth={2.6}
          >
            <circle cx="20" cy="20" r="18" stroke="var(--divider)" />
            <circle
              cx="20"
              cy="20"
              r="18"
              stroke={statusColor}
              strokeLinecap={total && percentage ? "round" : "butt"}
              pathLength="100"
              strokeDasharray={`${total ? Math.min(100, Math.max(0, percentage)) : 0} 100`}
            />
          </svg>
          {total ? `${percentage}%` : "—"}
        </div>
      </div>

      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 mt-auto border-t border-divider pt-3.5 text-xs text-muted-foreground">
        <span>
          <b className="text-card-foreground">
            {item.attendedClasses / factor} / {total}
          </b>{" "}
          {unit}
        </span>
        <span className={`flex items-center gap-1 font-semibold justify-self-end text-right ${statusTextCls}`}>
          {!!total && <Status className="w-3.5 h-3.5 shrink-0" />}
          <span className="truncate">{attendanceHint(item, lab)}</span>
        </span>
        <ChevronRight className="w-4 h-4 shrink-0 group-hover:text-primary transition-colors" />
      </div>
    </Link>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AttendancePage() {
  const { isLoggedIn, loading: authLoading } = useAuth();
  const isDetailRoute = useMatch("/dashboard/attendance/:classId");
  const isOnline = useOnlineStatus();

  const {
    data: attendanceRaw,
    loading,
    error,
    retry,
  } = useOfflineData<AttendanceRecord[]>({
    cacheKey: "deskly::cache::attendance",
    fetcher: async () => {
      const res = await getCurrentAttendance();
      if (res.success && res.semesterId) {
        localStorage.setItem("deskly::cache::attendance_semester", res.semesterId);
      }
      return res;
    },
    enabled: isLoggedIn && !authLoading,
  });

  const attendance = useMemo(() => attendanceRaw || [], [attendanceRaw]);
  const [filterType, setFilterType] = useState("all");

  const stats = useMemo(() => {
    let totalAttended = 0;
    let totalClasses = 0;
    attendance.forEach((r) => {
      totalAttended += r.attendedClasses ?? 0;
      totalClasses += r.totalClasses ?? 0;
    });
    return {
      totalCourses: attendance.length,
      totalAttended,
      totalClasses,
      overallPercentage: totalClasses > 0 ? Math.round((totalAttended / totalClasses) * 100) : 0,
    };
  }, [attendance]);

  const filteredAttendance = useMemo(() => {
    if (filterType === "below") return attendance.filter(belowTarget);
    if (filterType === "theory") {
      return attendance.filter((item) => {
        const t = item.courseType.toLowerCase();
        return t.includes("theory") && !t.includes("lab");
      });
    }
    if (filterType === "lab") {
      return attendance.filter((item) => item.courseType.toLowerCase().includes("lab"));
    }
    return attendance;
  }, [attendance, filterType]);

  if (isDetailRoute) {
    return <Outlet />;
  }

  const showOffline =
    attendance.length === 0 && (isOnline === false || isNetworkError(error, isOnline));

  if (showOffline) {
    return <OfflineDisplay onRetry={retry} />;
  }

  if (authLoading || (loading && attendance.length === 0)) {
    return <RecordsSkeleton page="attendance" metrics={4} />;
  }

  if (error && attendance.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <ErrorDisplay message={error} onRetry={retry} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {error && !isNetworkError(error, isOnline) && (
        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-destructive/10 border border-destructive/20 text-danger-text rounded-xl">
          <p className="text-xs font-semibold truncate">Sync failed — {error}</p>
          <button
            type="button"
            onClick={retry}
            className="text-xs font-bold uppercase tracking-wider shrink-0 border-0 bg-transparent text-danger-text cursor-pointer hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">
          My Attendance
        </h1>
        <div
          className="inline-flex items-center flex-wrap gap-1 p-1.5 rounded-full liquid-glass text-muted-foreground text-xs font-semibold"
          role="group"
          aria-label="Filter courses"
        >
          {[
            ["all", "All"],
            ["theory", "Theory"],
            ["lab", "Lab"],
            ["below", "Below 75%"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filterType === id}
              onClick={() => setFilterType(id)}
              className={`px-4 py-2 rounded-full transition-colors cursor-pointer ${
                filterType === id
                  ? "bg-record-fill text-primary-foreground"
                  : "hover:bg-hover-surface hover:text-card-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <dl
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        aria-label="Semester attendance"
      >
        <div className="flex items-center justify-between flex-wrap gap-2 p-4 sm:p-5 rounded-2xl bg-tone-1">
          <dt className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
            <BookOpen className="w-4 h-4 shrink-0" />
            Courses
          </dt>
          <dd className="text-2xl sm:text-3xl font-bold leading-none tracking-tight tabular-nums">
            {stats.totalCourses}
          </dd>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-2 p-4 sm:p-5 rounded-2xl bg-tone-2">
          <dt className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
            <CalendarDays className="w-4 h-4 shrink-0" />
            Attended
          </dt>
          <dd className="text-2xl sm:text-3xl font-bold leading-none tracking-tight tabular-nums">
            {stats.totalAttended}
            <small className="text-sm text-record-sub font-medium"> / {stats.totalClasses}</small>
          </dd>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-2 p-4 sm:p-5 rounded-2xl bg-tone-3">
          <dt className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
            <TrendingUp className="w-4 h-4 shrink-0" />
            Overall
          </dt>
          <dd
            className={`text-2xl sm:text-3xl font-bold leading-none tracking-tight tabular-nums ${
              !stats.totalClasses
                ? ""
                : stats.totalAttended * 4 >= stats.totalClasses * 3
                  ? "text-success"
                  : "text-danger-text"
            }`}
          >
            {stats.totalClasses ? `${stats.overallPercentage}%` : "—"}
          </dd>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-2 p-4 sm:p-5 rounded-2xl bg-tone-4">
          <dt className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            Required
          </dt>
          <dd className="text-2xl sm:text-3xl font-bold leading-none tracking-tight tabular-nums">
            75%
          </dd>
        </div>
      </dl>

      <section aria-label="Course attendance" aria-live="polite">
        {filteredAttendance.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredAttendance.map((item) => (
              <AttendanceCard key={item.classId} item={item} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl liquid-glass text-card-foreground p-8 flex flex-col items-center gap-3 text-center">
            <UserCheck className="w-6 h-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {!attendance.length
                ? "No attendance records yet."
                : filterType === "below"
                  ? "No courses below 75%."
                  : "No courses match this filter."}
            </p>
            {filterType !== "all" && (
              <button
                type="button"
                className="text-sm text-primary font-semibold hover:underline cursor-pointer"
                onClick={() => setFilterType("all")}
              >
                Show all courses
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
