import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { invoke } from "@tauri-apps/api/core";
import { useOfflineData } from "@/hooks/use-offline-data";

import { ErrorDisplay } from "@/components/error-display";
import { AcademicListSkeleton } from "@/components/AcademicRecords";
import SingleExamExportModal from "@/components/single-exam-export-modal";
import { generateExamGroupIcs } from "@/lib/calendar-export-utils";
import {
  Clock,
  CalendarDays,
  MapPin,
  AlertCircle,
  CalendarRange,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ExamScheduleEntry {
  examType: string;
  serialNo: number;
  courseCode: string;
  courseTitle: string;
  courseType: string;
  classId: string;
  slot: string;
  examDate: string;
  examSession: string;
  reportingTime: string;
  examTime: string;
  venue: string;
  seatLocation: string;
  seatNo: string;
}

interface ExamScheduleGroup {
  examType: string;
  schedules: ExamScheduleEntry[];
}

interface ExamScheduleResponse {
  success: boolean;
  data?: ExamScheduleGroup[];
  error?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseDateStr(str: string): Date | null {
  if (!str) return null;
  const cleanStr = str.trim();
  if (!cleanStr || cleanStr === "-" || cleanStr.toLowerCase() === "tba") return null;

  const parts = cleanStr.split(/[-/]/);
  if (parts.length < 3) return null;

  const day = parseInt(parts[0], 10);
  const monthPart = parts[1].trim();
  const year = parseInt(parts[2], 10);
  if (isNaN(day) || isNaN(year)) return null;

  const months: Record<string, number> = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };

  let month = 0;
  if (isNaN(Number(monthPart))) {
    month = months[monthPart.toLowerCase().substring(0, 3)] ?? -1;
    if (month === -1) return null;
  } else {
    month = parseInt(monthPart, 10) - 1;
    if (isNaN(month) || month < 0 || month > 11) return null;
  }

  return new Date(year, month, day);
}

function getCalendarDayDifference(d1: Date, d2: Date): number {
  const utc1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
  const utc2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

function parseExamTime(examDate: Date, examTimeStr: string): Date {
  const d = new Date(examDate.getTime());
  const timeParts = examTimeStr.split("-");
  if (timeParts.length === 0) return d;

  const startPart = timeParts[0].trim();
  const match = startPart.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (match) {
    let hr = parseInt(match[1], 10);
    const min = parseInt(match[2], 10);
    const ampm = match[3]?.toUpperCase();

    if (ampm === "PM" && hr !== 12) hr += 12;
    if (ampm === "AM" && hr === 12) hr = 0;
    d.setHours(hr, min, 0, 0);
  }
  return d;
}

function formatExamTypeLabel(type: string): string {
  const clean = type.trim().toUpperCase();
  if (clean === "CAT1") return "CAT 1";
  if (clean === "CAT2") return "CAT 2";
  if (clean === "FAT") return "FAT";
  return type;
}

function display(value?: string | number) {
  const text = String(value ?? "").trim();
  return text && text !== "-" ? text : "TBA";
}

function seat(exam: ExamScheduleEntry) {
  const location = display(exam.seatLocation);
  return `Seat ${display(exam.seatNo)}${location === "TBA" ? "" : ` · ${location}`}`;
}

function ExamRow({ exam, next }: { exam: ExamScheduleEntry; next?: ExamScheduleEntry }) {
  const date = parseDateStr(exam.examDate);
  const following = next && parseDateStr(next.examDate);
  const gap = date && following ? getCalendarDayDifference(date, following) - 1 : 0;
  return (
    <li>
      <div className="exam-row">
        <div className="exam-stamp">
          {date ? <>
            <strong>{date.getDate()}</strong>
            <span>{date.toLocaleString("en-US", { month: "short", year: "numeric" })}</span>
            <span>{date.toLocaleString("en-US", { weekday: "short" })}</span>
          </> : display(exam.examDate)}
        </div>
        <div className="exam-course">
          <span className="text-xs font-semibold text-(--record-ink)">{[exam.courseCode, exam.slot, exam.courseType].filter(Boolean).join(" · ")}</span>
          <h3 className="my-1 text-base font-bold">{exam.courseTitle}</h3>
          <p className="flex items-center gap-2 text-sm text-(--record-sub)">
            <Clock className="size-4 shrink-0" />{display(exam.examTime)}
            {exam.examSession && exam.examSession !== "-" && " · " + exam.examSession}
          </p>
        </div>
        <div className="exam-logistics text-sm">
          <p className="flex items-center gap-1.5 font-bold"><MapPin className="size-4 shrink-0" />{display(exam.venue)}</p>
          <p className="my-1">{seat(exam)}</p>
          <p className="text-xs text-(--record-sub)">Report at <b>{display(exam.reportingTime)}</b></p>
        </div>
        <div className="agenda-export">{date && <SingleExamExportModal entry={exam} />}</div>
      </div>
      {gap > 0 && <div className="flex items-center gap-3 px-5 text-xs text-(--record-sub)">
        <span className="flex-1 border-t border-dashed" />{gap} {gap === 1 ? "day" : "days"} between exams<span className="flex-1 border-t border-dashed" />
      </div>}
    </li>
  );
}

function ExamCountdownDigits({ targetDate }: { targetDate: Date }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const diffMs = Math.max(0, targetDate.getTime() - now);
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

  return (
    <div className="exam-countdown" role="timer" aria-label="Time until next exam">
      {[["Days", days], ["Hrs", hours], ["Mins", minutes], ["Secs", seconds]].map(([label, value]) => (
        <div key={label}><strong>{String(value).padStart(2, "0")}</strong>{label}</div>
      ))}
    </div>
  );
}

export default function ExamSchedulePage() {
  const { isLoggedIn, loading: authLoading } = useAuth();

  const {
    data: groupsRaw,
    loading,
    error,
    retry: load,
  } = useOfflineData<ExamScheduleGroup[]>({
    cacheKey: "deskly::cache::exam_schedule",
    fetcher: async () => {
      const res = await invoke<ExamScheduleResponse>("exam_schedule_get", { semesterSubId: null });
      return {
        success: res.success,
        data: res.data,
        error: res.error,
      };
    },
    enabled: isLoggedIn && !authLoading,
  });

  const groups = useMemo(() => groupsRaw || [], [groupsRaw]);
  const [selectedTab, setSelectedTab] = useState<string>("");
  const [exportError, setExportError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  useEffect(() => {
    if (groups.length > 0 && (!selectedTab || !groups.some((g) => g.examType === selectedTab))) {
      setSelectedTab(groups[0].examType);
    }
  }, [groups, selectedTab]);

  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const activeSchedules = useMemo(() => {
    const group = groups.find((g) => g.examType === selectedTab);
    if (!group) return [];
    return [...group.schedules].sort((a, b) => {
      const da = parseDateStr(a.examDate);
      const db = parseDateStr(b.examDate);
      if (da && db) return parseExamTime(da, a.examTime).getTime() - parseExamTime(db, b.examTime).getTime();
      if (da) return -1;
      if (db) return 1;
      return a.serialNo - b.serialNo;
    });
  }, [groups, selectedTab]);

  const handleDownloadGroupIcs = async () => {
    if (exporting) return;
    setExportError(false);
    setExporting(true);
    try {
      const icsContent = generateExamGroupIcs(activeSchedules);
      const filename = `${formatExamTypeLabel(selectedTab).replace(/\s+/g, "_")}_Exam_Schedule.ics`;
      await invoke("save_calendar_file", {
        content: icsContent,
        filename,
      });
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };

  const tabsList = useMemo(() => {
    return groups.map((g) => {
      const label = formatExamTypeLabel(g.examType);
      const validDates = g.schedules
        .map((s) => parseDateStr(s.examDate))
        .filter((d): d is Date => d !== null);

      if (validDates.length === 0) {
        return { id: g.examType, label, range: "Pending" };
      }

      const minDate = new Date(Math.min(...validDates.map((d) => d.getTime())));
      const maxDate = new Date(Math.max(...validDates.map((d) => d.getTime())));
      const fmt = (d: Date) =>
        `${d.getDate()} ${d.toLocaleString("en-US", { month: "short" })}`;

      return { id: g.examType, label, range: `${fmt(minDate)} – ${fmt(maxDate)}` };
    });
  }, [groups]);

  const nextExamInfo = useMemo(() => {
    const allExams = groups.flatMap((g) => g.schedules);
    const futureExams = allExams
      .map((s) => {
        const d = parseDateStr(s.examDate);
        if (!d || !/\d{1,2}:\d{2}/.test(s.examTime)) return null;
        return { exam: s, targetDate: parseExamTime(d, s.examTime) };
      })
      .filter(
        (item): item is { exam: ExamScheduleEntry; targetDate: Date } =>
          item !== null && item.targetDate.getTime() > currentTime.getTime()
      )
      .sort((a, b) => a.targetDate.getTime() - b.targetDate.getTime());

    if (futureExams.length === 0) return null;

    const { exam, targetDate } = futureExams[0];
    const dateFormatted = targetDate.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    return { exam, dateFormatted, targetDate };
  }, [groups, currentTime]);

  const tabStats = useMemo(() => {
    if (activeSchedules.length === 0) {
      return { totalExams: 0, upcomingExams: 0, span: "0d" };
    }

    const validDates = activeSchedules
      .map((s) => parseDateStr(s.examDate))
      .filter((d): d is Date => d !== null);

    const upcomingCount = activeSchedules.filter((s) => {
      const d = parseDateStr(s.examDate);
      if (!d) return false;
      if (/\d{1,2}:\d{2}/.test(s.examTime)) return parseExamTime(d, s.examTime) > currentTime;
      return d.setHours(23, 59, 59, 999) > currentTime.getTime();
    }).length;

    if (validDates.length === 0) {
      return {
        totalExams: activeSchedules.length,
        upcomingExams: 0,
        span: "TBA",
      };
    }

    const minDate = Math.min(...validDates.map((d) => d.getTime()));
    const maxDate = Math.max(...validDates.map((d) => d.getTime()));
    const days = Math.floor((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 1;

    return {
      totalExams: activeSchedules.length,
      upcomingExams: upcomingCount,
      span: `${days}d`,
    };
  }, [activeSchedules, currentTime]);

  if (authLoading || (loading && groups.length === 0)) {
    return <AcademicListSkeleton page="exams" />;
  }

  const isNotReleased = error?.includes("Could not find exam schedule table");

  if (error && groups.length === 0 && !isNotReleased) {
    return (
      <div data-plain className="flex h-full items-center justify-center">
        <ErrorDisplay message={error} onRetry={load} />
      </div>
    );
  }

  const activeTabMeta = tabsList.find((t) => t.id === selectedTab);
  const reportingMins = selectedTab.toUpperCase().includes("FAT") ? "30" : "15";

  return (
    <div className="desk-page records">
      <div className="record-toolbar">
        <div>
          <h1>My Exams</h1>
          {activeTabMeta && <p className="record-caption">{activeTabMeta.label} · {activeTabMeta.range}</p>}
        </div>
        <div className="exam-controls">
          {!!tabsList.length && (
            <div className="attendance-filters" role="group" aria-label="Exam type">
              {tabsList.map(tab => (
                <button key={tab.id} aria-pressed={selectedTab === tab.id} disabled={exporting}
                  onClick={() => { setSelectedTab(tab.id); setExportError(false); }}>{tab.label}</button>
              ))}
            </div>
          )}
          {activeSchedules.some(item => parseDateStr(item.examDate)) && (
            <button className="record-action" onClick={handleDownloadGroupIcs} disabled={exporting || loading} aria-busy={exporting}>
              <CalendarRange size="1.2em" />{exporting ? "Exporting…" : `Export ${formatExamTypeLabel(selectedTab)}`}
            </button>
          )}
        </div>
      </div>
      {exportError && <p role="alert" className="record-note">Could not save the calendar file. Please try again.</p>}
      {error && !isNotReleased && <div role="alert" className="record-note">Showing saved exams. {error} <button onClick={load}>Retry</button></div>}
      {isNotReleased || !groups.length ? (
        <div className="record-note">The exam schedule is not available for this semester yet. <button onClick={load}>Retry</button></div>
      ) : (
        <div className="grid items-start gap-(--gap) lg:grid-cols-[minmax(16rem,28%)_minmax(0,1fr)]">
          <aside className="min-w-0 overflow-hidden rounded-3xl bg-card text-card-foreground wrap-anywhere">
            {nextExamInfo ? (
              <>
                <div className="bg-(--tone-2) p-4 lg:p-6">
                  <h2 className="flex items-center gap-2 text-sm font-bold"><CalendarDays className="size-4" />Next exam</h2>
                  <ExamCountdownDigits targetDate={nextExamInfo.targetDate} />
                </div>
                <div className="p-4 lg:p-6">
                  <p className="text-xs font-semibold text-(--record-ink)">{formatExamTypeLabel(nextExamInfo.exam.examType)} · {nextExamInfo.exam.courseCode}</p>
                  <h3 className="mt-1 text-base font-bold lg:mt-2 lg:text-xl">{nextExamInfo.exam.courseTitle}</h3>
                  <p className="mt-2 text-sm font-semibold lg:mt-4">{nextExamInfo.dateFormatted}</p>
                  <p className="mt-1 text-sm">{nextExamInfo.exam.examTime}</p>
                  <p className="mt-2 flex items-center gap-2 text-sm font-bold lg:mt-4"><MapPin className="size-4 shrink-0" />{display(nextExamInfo.exam.venue)}</p>
                  <p className="mt-1 text-sm">{seat(nextExamInfo.exam)}</p>
                  <p className="mt-2 text-sm text-(--record-sub)">Report at {display(nextExamInfo.exam.reportingTime)}</p>
                </div>
              </>
            ) : <p className="p-5">No upcoming exams with a confirmed start time.</p>}
          </aside>
          <section className="min-w-0 rounded-3xl bg-card text-card-foreground">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
              <h2 className="font-bold">{activeTabMeta?.label} schedule</h2>
              <p className="text-xs font-medium text-(--record-sub)">{tabStats.totalExams} {tabStats.totalExams === 1 ? "exam" : "exams"} · {tabStats.upcomingExams} upcoming · Span {tabStats.span}</p>
            </div>
            <div className="flex gap-2 border-b px-5 py-3 text-xs leading-relaxed text-(--record-sub)">
              <AlertCircle className="size-4 shrink-0" />
              <p>For {activeTabMeta?.label}, arrive {reportingMins} minutes before reporting time. If it’s missing, use the exam start time.</p>
            </div>
            {activeSchedules.length ? (
              <ol aria-label={`${activeTabMeta?.label} schedule`}>
                {activeSchedules.map((exam, i) => (
                  <ExamRow key={`${selectedTab}-${exam.courseCode}-${i}`} exam={exam} next={activeSchedules[i + 1]} />
                ))}
              </ol>
            ) : <p className="p-6">No exams listed for this selection. Check the semester or VTOP records.</p>}
          </section>
        </div>
      )}
    </div>
  );
}
