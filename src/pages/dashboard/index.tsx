import { useMemo, useState, useRef, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { invoke } from "@tauri-apps/api/core";
import { Link, useOutletContext } from "react-router-dom";
import { useOfflineData } from "@/hooks/use-offline-data";
import { DesktopSkeleton } from "@/components/DesktopSkeleton";
import { DashboardCalendar } from "@/components/DashboardCalendar";
import { DashboardFeedback } from "@/components/DashboardFeedback";
import {
  getFeedbackStatus,
  type FeedbackStatus,
  getStudentProfile,
  getStudentProfileImage,
  getStudentGradeView,
  ProfileData,
} from "@/lib/features";
import { getCurrentAttendance, AttendanceRecord } from "@/lib/attendance";
import { getStudentOdDetails, StudentOdDetails } from "@/lib/od";
import {
  GraduationCap,
  UserCheck,
  Layers,
  Trophy,
  CalendarCheck,
  LibraryBig,
  Medal,
  Calendar,
  BookOpen,
  FileText,
  Clock,
  Settings,
  ChevronRight,
  Award,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type CgpaData = {
  totalCreditsRequired: number;
  earnedCredits: number;
  currentCgpa: number;
  nonGradedCore: number;
};

type GpaTrendPoint = {
  id: string;
  name: string;
  gpa: number;
};

// ─── API ──────────────────────────────────────────────────────────────────────

async function getCgpaPage() {
  try {
    return await invoke<{ success: boolean; cgpaData?: CgpaData; error?: string }>(
      "get_cgpa_page"
    );
  } catch (e: unknown) {
    return { success: false, error: String(e) };
  }
}

function getCubicBezierPath(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C ${(p1.x + (p2.x - p0.x) * 0.15).toFixed(1)} ${(p1.y + (p2.y - p0.y) * 0.15).toFixed(1)}, ${(p2.x - (p3.x - p1.x) * 0.15).toFixed(1)} ${(p2.y - (p3.y - p1.y) * 0.15).toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

const QUICK_LINKS = [
  { label: "Timetable", path: "/dashboard/timetable", icon: Calendar },
  { label: "Attendance", path: "/dashboard/attendance", icon: BookOpen },
  { label: "My Marks", path: "/dashboard/marks", icon: FileText },
  { label: "Academic Calendar", path: "/dashboard/academic-calendar", icon: Clock },
  { label: "Settings", path: "/dashboard/settings", icon: Settings },
];

const CARD_TONES = ["bg-tone-1", "bg-tone-2", "bg-tone-3", "bg-tone-4"] as const;

// ─── GPA Graph ────────────────────────────────────────────────────────────────

function GpaTrendGraph({ points }: { points: GpaTrendPoint[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [{ width: containerW, height: H, em }, setSize] = useState({
    width: 0,
    height: 0,
    em: 0,
  });
  const [activeIdx, setActiveIdx] = useState(points.length - 1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver(([{ contentRect }]) =>
      setSize({
        width: Math.floor(contentRect.width),
        height: Math.floor(contentRect.height),
        em: parseFloat(getComputedStyle(el).fontSize),
      })
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  if (!points || points.length === 0) return null;

  const PX = Math.min(containerW * 0.09, em * 3);
  const PT = em * 2;
  const PB = em * 2.5;
  const width = Math.max(containerW, points.length * em * 4);
  const CW = width - PX * 2;
  const CH = H - PT - PB;

  const gpas = points.map((p) => p.gpa);
  const minG = Math.max(0, Math.floor(Math.min(...gpas) - 0.5));
  const range = 10 - minG || 1;

  const coords = points.map((pt, i) => ({
    x: points.length === 1 ? width / 2 : PX + (i / (points.length - 1)) * CW,
    y: PT + CH - ((pt.gpa - minG) / range) * CH,
    diff: i > 0 ? pt.gpa - points[i - 1].gpa : null,
    pt,
  }));

  const pathD = getCubicBezierPath(coords.map((c) => ({ x: c.x, y: c.y })));
  const active = coords[activeIdx] ?? coords[coords.length - 1];
  const gridVals = [6, 7, 8, 9, 10].filter((v) => v >= minG);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-base sm:text-lg tracking-tight text-card-foreground">
          GPA history
        </h2>
      </div>
      <p className="text-xs text-muted-foreground mt-1.5">
        {active.pt.name} · <b className="text-foreground">{active.pt.gpa.toFixed(2)} GPA</b>
        {active.diff !== null && (
          <strong className="text-primary ml-1.5">
            {active.diff >= 0 ? "+" : ""}
            {active.diff.toFixed(2)}
          </strong>
        )}
      </p>
      <div
        ref={containerRef}
        className="flex-1 min-h-44 text-xs overflow-x-auto overflow-y-hidden"
        style={{ contain: "size" }}
      >
        {containerW > 0 && (
          <svg width={width} height={H} className="block overflow-visible">
            {gridVals.map((v) => {
              const y = PT + CH - ((v - minG) / range) * CH;
              return (
                <g key={v}>
                  <line
                    x1={PX - em / 2}
                    y1={y}
                    x2={width - PX + em / 2}
                    y2={y}
                    stroke="var(--border)"
                    strokeOpacity={0.25}
                    strokeDasharray="4 5"
                    strokeWidth={0.8}
                  />
                  <text
                    x={PX - em * 0.65}
                    y={y + em * 0.32}
                    textAnchor="end"
                    fontSize=".9em"
                    fill="var(--muted-foreground)"
                    fontFamily="system-ui"
                  >
                    {v}
                  </text>
                </g>
              );
            })}

            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke="var(--primary)"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {coords.map((c, i) => {
              const sel = activeIdx === i;
              return (
                <g
                  key={c.pt.id}
                  role="button"
                  tabIndex={0}
                  aria-label={c.pt.name}
                  onFocus={() => setActiveIdx(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setActiveIdx(i);
                  }}
                  onMouseEnter={() => setActiveIdx(i)}
                  onClick={() => setActiveIdx(i)}
                  style={{ cursor: "pointer" }}
                >
                  {sel && (
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={em * 0.9}
                      fill="var(--primary)"
                      fillOpacity={0.08}
                    />
                  )}
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={em * (sel ? 0.4 : 0.27)}
                    fill={sel ? "var(--card)" : "var(--primary)"}
                    stroke="var(--primary)"
                    strokeWidth={sel ? 2 : 0}
                  />
                  <text
                    x={c.x}
                    y={c.y - em}
                    textAnchor="middle"
                    fontSize="1em"
                    fontWeight={sel ? 700 : 500}
                    fill="var(--foreground)"
                    fontFamily="system-ui"
                  >
                    {c.pt.gpa.toFixed(2)}
                  </text>
                  <text
                    x={c.x}
                    y={H - em * 0.55}
                    textAnchor="middle"
                    fontSize=".9em"
                    fontWeight={sel ? 600 : 400}
                    fill={sel ? "var(--primary)" : "var(--muted-foreground)"}
                    fontFamily="system-ui"
                  >
                    {c.pt.name
                      .replace(/semester/gi, "Sem")
                      .replace(/20\d\d/g, "")
                      .trim()
                      .slice(0, 8) || c.pt.name.slice(0, 8)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function DashboardHomePage() {
  const { isLoggedIn, loading: authLoading } = useAuth();

  const {
    data: combinedData,
    loading,
    error,
    isStale,
    retry: loadData,
  } = useOfflineData<{
    cgpaData: CgpaData | null;
    feedbackData: FeedbackStatus[] | null;
    profile: ProfileData | null;
    profileImageUrl?: string | null;
    gpaTrend: GpaTrendPoint[];
    attendanceData: AttendanceRecord[] | null;
    odDetails: StudentOdDetails | null;
  }>({
    cacheKey: "deskly::cache::dashboard",
    fetcher: async () => {
      const profileRes = await getStudentProfile().catch(() => null);
      const profileImgRes = await getStudentProfileImage(
        profileRes?.success ? profileRes.data?.student?.registerNumber : undefined
      ).catch(() => null);
      const cgpaRes = await getCgpaPage().catch((e) => ({
        success: false,
        error: String(e),
        cgpaData: undefined,
      }));
      const feedbackRes = await getFeedbackStatus().catch((e) => ({
        success: false,
        error: String(e),
        data: undefined,
      }));
      const gradeRes = await getStudentGradeView().catch(() => null);
      const attendanceRes = await getCurrentAttendance().catch(() => null);
      const odRes = await getStudentOdDetails().catch(() => null);

      if (attendanceRes?.success && attendanceRes.data) {
        try {
          localStorage.setItem("deskly::cache::attendance", JSON.stringify(attendanceRes.data));
          if (attendanceRes.semesterId) {
            localStorage.setItem(
              "deskly::cache::attendance_semester",
              attendanceRes.semesterId
            );
          }
        } catch {}
      }

      if (odRes?.success && odRes.data) {
        try {
          localStorage.setItem("deskly::cache::od", JSON.stringify(odRes.data));
        } catch {}
      }

      let gpaTrend: GpaTrendPoint[] = [];
      if (gradeRes?.success && gradeRes.data) {
        const sems = gradeRes.data.semesters || [];
        if (sems.length > 0) {
          const results = [];
          for (const sem of sems) {
            if (sem.id === gradeRes.data?.semesterSubId) {
              results.push({ id: sem.id, name: sem.name, gpa: gradeRes.data!.gpa ?? null });
            } else {
              const r = await getStudentGradeView(sem.id).catch(() => null);
              results.push({
                id: sem.id,
                name: sem.name,
                gpa: r?.success && r.data?.gpa !== undefined ? r.data.gpa : null,
              });
            }
          }
          gpaTrend = results.filter((r): r is GpaTrendPoint => r.gpa !== null).reverse();
        }
      }

      const data = {
        cgpaData: cgpaRes.success && cgpaRes.cgpaData ? cgpaRes.cgpaData : null,
        feedbackData: feedbackRes.success && feedbackRes.data ? feedbackRes.data : null,
        profile: profileRes?.success && profileRes.data ? profileRes.data : null,
        profileImageUrl:
          profileImgRes?.success && profileImgRes.dataUrl ? profileImgRes.dataUrl : null,
        gpaTrend,
        attendanceData: attendanceRes?.success && attendanceRes.data ? attendanceRes.data : null,
        odDetails: odRes?.success && odRes.data ? odRes.data : null,
      };

      if (!cgpaRes.success && !feedbackRes.success && !profileRes?.success) {
        return {
          success: false,
          error: cgpaRes.error || feedbackRes.error || "Failed to load dashboard data.",
        };
      }
      return { success: true, data };
    },
    enabled: isLoggedIn && !authLoading,
  });

  const cgpaData = combinedData?.cgpaData ?? null;
  const feedbackData = combinedData?.feedbackData ?? null;
  const profile = combinedData?.profile ?? null;
  const avatarSrc = combinedData?.profileImageUrl || profile?.student?.photoUrl || null;
  const gpaTrend = combinedData?.gpaTrend ?? [];

  const attendanceData = useMemo(() => {
    if (combinedData?.attendanceData && combinedData.attendanceData.length > 0) {
      return combinedData.attendanceData;
    }
    try {
      const cached = localStorage.getItem("deskly::cache::attendance");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return null;
  }, [combinedData?.attendanceData]);

  const attendanceStats = useMemo(() => {
    if (!attendanceData || attendanceData.length === 0) return null;
    let totalAttended = 0;
    let totalClasses = 0;
    for (const item of attendanceData) {
      totalAttended += item.attendedClasses ?? 0;
      totalClasses += item.totalClasses ?? 0;
    }
    const percentage = totalClasses > 0 ? (totalAttended / totalClasses) * 100 : 0;
    return {
      percentage,
      formattedPct: percentage.toFixed(1),
      totalAttended,
      totalClasses,
      totalCourses: attendanceData.length,
    };
  }, [attendanceData]);

  const odDetails = useMemo(() => {
    if (combinedData?.odDetails) return combinedData.odDetails;
    try {
      const cached = localStorage.getItem("deskly::cache::od");
      if (cached) return JSON.parse(cached);
    } catch {}
    return null;
  }, [combinedData?.odDetails]);

  const { setAvatar, today } = useOutletContext<{
    setAvatar: (value: string | null) => void;
    today: Date;
  }>();

  useEffect(() => {
    if (combinedData) setAvatar(avatarSrc);
  }, [avatarSrc, combinedData, setAvatar]);

  const progress = cgpaData?.totalCreditsRequired
    ? Math.min(100, (cgpaData.earnedCredits / cgpaData.totalCreditsRequired) * 100)
    : null;

  const cards = [
    {
      label: "Cumulative GPA",
      icon: GraduationCap,
      art: Trophy,
      path: "grades",
      value: cgpaData?.currentCgpa.toFixed(2),
      unit: "/ 10.00",
      detail: cgpaData && `${cgpaData.nonGradedCore} non-graded core`,
    },
    {
      label: "Attendance",
      icon: UserCheck,
      art: CalendarCheck,
      path: "attendance",
      value: attendanceStats && `${attendanceStats.formattedPct}%`,
      detail:
        attendanceStats &&
        `${attendanceStats.totalAttended} / ${attendanceStats.totalClasses} classes · ${attendanceStats.totalCourses} courses`,
      progress: attendanceStats?.percentage,
    },
    {
      label: "Degree progress",
      icon: Layers,
      art: LibraryBig,
      path: "curriculum",
      value: progress !== null ? `${progress.toFixed(0)}%` : null,
      detail:
        cgpaData && `${cgpaData.earnedCredits} / ${cgpaData.totalCreditsRequired} credits earned`,
      progress,
    },
    {
      label: "On duty",
      icon: Award,
      art: Medal,
      path: "od",
      value: odDetails?.totalCount,
      unit: "hours",
      detail: odDetails && `${odDetails.records.length} events · View details`,
    },
  ];

  const pending = authLoading || loading;

  return (
    <div className="flex flex-1 flex-col gap-4 min-w-0">
      {(error || isStale) && (
        <div className="bg-card px-4 py-2.5 rounded-2xl text-xs text-muted-foreground shadow-xs">
          {isStale ? "Showing saved dashboard data." : "Couldn’t load dashboard data."}
          <button
            type="button"
            onClick={loadData}
            className="text-primary font-semibold ml-2 hover:underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Bento Grid: 1-col mobile, 2-col md/lg (768–1279px), 4-col xl+ (>=1280px) */}
      <div className="flex-1 grid gap-3 sm:gap-4 grid-cols-1 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.15fr)] xl:grid-rows-2 items-stretch">
        {/* Academic Overview Stats */}
        <section
          aria-label="Academic overview"
          aria-busy={pending}
          className="xl:row-span-2 rounded-2xl liquid-glass text-card-foreground p-3 sm:p-4 grid grid-cols-2 xl:grid-cols-1 xl:grid-rows-4 gap-3 min-w-0 overflow-hidden"
        >
          {pending && !combinedData
            ? cards.map((card) => (
                <DesktopSkeleton
                  key={card.path}
                  label={card.label}
                  className="p-3.5 rounded-2xl bg-muted min-h-28"
                />
              ))
            : cards.map(
                ({ label, icon: Icon, art: Art, path, value, unit, detail, progress }, idx) => (
                  <Link
                    to={`/dashboard/${path}`}
                    key={path}
                    className={`group relative isolate overflow-clip rounded-2xl p-3.5 sm:p-4 flex flex-col items-start justify-between gap-2 ${CARD_TONES[idx]}`}
                  >
                    <Art
                      className="absolute w-[46%] h-auto -right-[5%] top-[20%] -rotate-12 opacity-[0.08] group-hover:opacity-[0.14] transition-opacity -z-10 pointer-events-none"
                      strokeWidth={1.3}
                    />
                    <h2 className="flex items-center gap-2 text-xs sm:text-sm font-medium tracking-tight text-foreground">
                      <span className="p-2 rounded-xl bg-card text-primary grid place-items-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span>{label}</span>
                    </h2>
                    <div className="text-2xl sm:text-3xl font-semibold tracking-tight leading-none tabular-nums text-foreground">
                      {value ?? "—"}{" "}
                      {value != null && unit && (
                        <small className="text-xs font-medium tracking-normal text-muted-foreground">
                          {unit}
                        </small>
                      )}
                    </div>
                    {progress != null && (
                      <progress
                        value={progress}
                        max={100}
                        aria-label={label}
                        className="desk-progress w-[70%] h-1 rounded-full bg-foreground/10 text-foreground"
                      />
                    )}
                    <span className="inline-flex items-center gap-1 max-w-full px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground group-hover:bg-primary-hover text-[11px] font-medium transition-colors">
                      <span className="truncate">{detail ?? "Unavailable"}</span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    </span>
                  </Link>
                )
              )}
        </section>

        {/* GPA Performance Graph */}
        <section className="xl:col-span-2 rounded-2xl liquid-glass text-card-foreground p-4 sm:p-5 xl:p-6 min-w-0 overflow-hidden">
          {gpaTrend.length ? (
            <GpaTrendGraph points={gpaTrend} />
          ) : (
            <div className="flex h-full flex-col">
              <h2 className="font-semibold text-base sm:text-lg tracking-tight">GPA history</h2>
              {pending ? (
                <DesktopSkeleton className="flex-1 min-h-36" label="Loading semester results" />
              ) : (
                <p className="text-xs text-muted-foreground mt-2">
                  No semester results available.
                </p>
              )}
            </div>
          )}
        </section>

        {/* Calendar (Right column spanning 2 rows on md+ and xl+) */}
        <DashboardCalendar
          today={today}
          className="md:col-start-2 md:row-start-1 md:row-span-2 xl:col-start-4 xl:row-start-1 xl:row-span-2"
        />

        {/* Quick Links */}
        <section className="rounded-2xl liquid-glass text-card-foreground p-4 sm:p-5 xl:p-6 min-w-0 overflow-hidden flex flex-col gap-2">
          <h2 className="font-semibold text-base sm:text-lg tracking-tight mb-1">Quick access</h2>
          {QUICK_LINKS.map(({ icon: Icon, label, path }) => (
            <Link
              to={path}
              key={path}
              className="w-full min-w-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-muted hover:bg-hover-surface text-xs sm:text-sm font-semibold text-card-foreground transition-colors"
            >
              <Icon className="w-4 h-4 text-primary shrink-0" />
              <span className="truncate flex-1 min-w-0">{label}</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
            </Link>
          ))}
        </section>

        {/* Feedback Status */}
        <DashboardFeedback records={feedbackData} loading={pending} />
      </div>
    </div>
  );
}
