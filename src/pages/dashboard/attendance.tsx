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
  const unit = (n: number) => lab ? (n === 1 ? "lab" : "labs") : (n === 1 ? "class" : "classes");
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
  const unit = lab ? (total === 1 ? "lab" : "labs") : (total === 1 ? "class" : "classes");
  const Status = below ? ArrowUpRight : CheckCircle2;
  const percentage = Math.round(item.attendancePercentage);

  return (
    <Link
      to={`/dashboard/attendance/${item.classId}`}
      state={{ record: item }}
      className="record-card"
      data-status={!total ? "empty" : below ? "below" : "met"}
    >
      <div className="record-body">
        <div>
          <div className="record-code">
            <strong>{item.courseCode}</strong>
            {item.slot && <span>{item.slot}</span>}
            <span>{type}</span>
          </div>
          <h2>{item.courseTitle}</h2>
          {item.faculty?.name && <p><User size="1em" />{item.faculty.name}</p>}
        </div>
        <div className="attendance-ring">
          <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <circle cx="20" cy="20" r="18" stroke="var(--divider)" />
            <circle cx="20" cy="20" r="18" stroke="var(--status)" strokeLinecap={total && percentage ? "round" : "butt"}
              pathLength="100" strokeDasharray={`${total ? Math.min(100, Math.max(0, percentage)) : 0} 100`} />
          </svg>
          {total ? `${percentage}%` : "—"}
        </div>
      </div>
      <div className="attendance-foot">
        <span><b>{item.attendedClasses / factor} / {total}</b> {unit}</span>
        <span>{!!total && <Status size="1.15em" />}{attendanceHint(item, lab)}</span>
        <ChevronRight size="1.3em" />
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

  const showOffline = attendance.length === 0 && (isOnline === false || isNetworkError(error, isOnline));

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
    <div className="desk-page records">
      {/* Error banner */}
      {error && !isNetworkError(error, isOnline) && (
        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-destructive/10 border border-destructive/20 text-danger-text rounded-lg">
          <p className="text-xs font-semibold truncate">Sync failed — {error}</p>
          <button onClick={retry} className="text-xs font-bold uppercase tracking-wider shrink-0 border-0 bg-transparent text-danger-text cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <div className="record-toolbar">
        <h1>My Attendance</h1>
        <div className="attendance-filters" role="group" aria-label="Filter courses">
          {[
            ["all", "All"],
            ["theory", "Theory"],
            ["lab", "Lab"],
            ["below", "Below 75%"],
          ].map(([id, label]) => (
            <button key={id} aria-pressed={filterType === id} onClick={() => setFilterType(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <dl className="record-summary" aria-label="Semester attendance">
        <div><dt><BookOpen />Courses</dt><dd>{stats.totalCourses}</dd></div>
        <div><dt><CalendarDays />Attended</dt><dd>{stats.totalAttended}<small> / {stats.totalClasses}</small></dd></div>
        <div>
          <dt><TrendingUp />Overall</dt>
          <dd className={!stats.totalClasses ? "" : stats.totalAttended * 4 >= stats.totalClasses * 3 ? "text-success" : "text-danger-text"}>
            {stats.totalClasses ? `${stats.overallPercentage}%` : "—"}
          </dd>
        </div>
        <div><dt><ShieldCheck />Required</dt><dd>75%</dd></div>
      </dl>

      <section aria-label="Course attendance" aria-live="polite">
        {filteredAttendance.length ? (
          <div className="record-grid">
            {filteredAttendance.map(item => <AttendanceCard key={item.classId} item={item} />)}
          </div>
        ) : (
          <div className="desk-sheet flex flex-col items-center gap-3 text-center">
            <UserCheck />
            <p>{!attendance.length ? "No attendance records yet." : filterType === "below"
              ? "No courses below 75%." : "No courses match this filter."}</p>
            {filterType !== "all" && <button className="text-primary font-semibold" onClick={() => setFilterType("all")}>Show all courses</button>}
          </div>
        )}
      </section>
    </div>
  );
}
