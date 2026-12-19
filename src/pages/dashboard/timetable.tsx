import { useEffect, useState } from "react";
import { addDays, format, startOfWeek } from "date-fns";
import { Check, Clock, MapPin, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useOfflineData } from "@/hooks/use-offline-data";
import { getTimetableWeekly, type ScheduleEntry, type WeeklySchedule } from "@/lib/features";
import { getCurrentAttendance, type AttendanceRecord } from "@/lib/attendance";
import { ErrorDisplay } from "@/components/error-display";
import { AcademicListSkeleton } from "@/components/AcademicRecords";
import { DesktopSkeleton } from "@/components/DesktopSkeleton";
import CalendarExportPopover from "@/components/calendar-export-popover";
import SingleCourseExportModal from "@/components/single-course-export-modal";

const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

function minutes(value: string) {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return NaN;
  const hour = Number(match[1]);
  const period = match[3]?.toUpperCase();
  return (period ? hour % 12 + (period === "PM" ? 12 : 0) : hour) * 60 + Number(match[2]);
}

function isLab(entry: ScheduleEntry) {
  return /lab/i.test(entry.courseType) || /^L\d/i.test(entry.slot);
}

function summarize(entries: ScheduleEntry[]) {
  const labs = entries.filter(isLab).length;
  const duration = entries.reduce((sum, entry) => {
    const diff = minutes(entry.endTime) - minutes(entry.startTime);
    return sum + (diff > 0 ? diff : 0);
  }, 0);
  const hours = Math.floor(duration / 60);
  return {
    total: entries.length, labs, theory: entries.length - labs,
    duration: [hours && `${hours}h`, duration % 60 && `${duration % 60}m`].filter(Boolean).join(" ") || "0m",
  };
}

function ClassAttendance({ record }: { record: AttendanceRecord }) {
  const { attendedClasses, totalClasses, attendancePercentage } = record;
  const margin = 4 * attendedClasses - 3 * totalClasses;
  const canMiss = Math.floor(margin / 3);
  const slots = margin < 0 ? -margin : canMiss;
  const hint = slots ? ` · ${margin < 0 ? "Attend" : "Can miss"} ${slots}${margin < 0 ? " more" : ""} ${slots === 1 ? "slot" : "slots"}` : "";
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium pt-3 border-t border-divider lg:pt-0 lg:border-0">
      <span>Attendance <b>{attendedClasses} / {totalClasses}</b></span>
      {!!totalClasses && (
        <strong className={margin < 0 ? "text-danger-text" : "text-success"}>
          {attendancePercentage}%{hint}
        </strong>
      )}
      <progress
        aria-label="Attendance"
        max={100}
        value={attendancePercentage}
        className={`desk-progress block w-full h-1.5 rounded-full bg-divider ${margin < 0 ? "text-destructive" : "text-success"}`}
      />
    </div>
  );
}

export default function TimetablePage() {
  const { isLoggedIn, loading: authLoading } = useAuth();
  const enabled = isLoggedIn && !authLoading;
  const timetable = useOfflineData<WeeklySchedule>({
    cacheKey: "deskly::cache::timetable",
    fetcher: () => getTimetableWeekly(),
    enabled,
    isEmpty: value => Object.values(value).every(entries => !entries.length),
  });
  const attendance = useOfflineData<AttendanceRecord[]>({
    cacheKey: "deskly::cache::timetable_attendance",
    fetcher: getCurrentAttendance,
    enabled,
  });
  const [now, setNow] = useState(() => new Date());
  const [picked, setPicked] = useState<number>();
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const schedule = timetable.data;
  const empty = !schedule || days.every(day => !schedule[day]?.length);
  if (authLoading || (timetable.loading && empty)) return <AcademicListSkeleton page="timetable" />;
  if (timetable.error && empty) return <ErrorDisplay message={timetable.error} onRetry={timetable.retry} />;

  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const today = (now.getDay() + 6) % 7;
  const selected = picked ?? today;
  const date = addDays(monday, selected);
  const week = days.map(day => [...(schedule?.[day] ?? [])].sort((a, b) => minutes(a.startTime) - minutes(b.startTime)));
  const entries = week[selected];
  const daily = summarize(entries);
  const totals = summarize(week.flat());
  const time = now.getHours() * 60 + now.getMinutes();
  const next = week[today].find(entry => minutes(entry.startTime) > time);
  const current = week[today].find(entry => minutes(entry.startTime) <= time && minutes(entry.endTime) > time);
  const focus = current ?? next;

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">My Timetable</h1>
          <p className="text-xs sm:text-sm text-record-sub mt-1">{format(date, "EEEE, d MMMM yyyy")}</p>
        </div>
        {schedule && !empty && (
          <CalendarExportPopover
            schedule={schedule}
            weekStartDate={monday}
            className="bg-card text-card-foreground border-0 rounded-2xl px-4 py-2.5 h-auto font-semibold shadow-xs hover:bg-hover-surface"
          />
        )}
      </div>
      {timetable.error && (
        <div role="alert" className="rounded-2xl bg-card text-card-foreground p-4 shadow-xs text-center text-sm">
          Showing saved timetable. {timetable.error}{" "}
          <button type="button" onClick={timetable.retry} className="text-record-ink font-semibold underline cursor-pointer">
            Retry
          </button>
        </div>
      )}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(13rem,19%)_minmax(0,1fr)] xl:gap-5">
        <section className="rounded-3xl liquid-glass p-3 text-card-foreground lg:p-3" aria-label="Weekly overview">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 px-2 py-2">
            <h2 className="font-bold">Week of {format(monday, "d MMM")}</h2>
            <button className="text-xs font-semibold text-(--record-ink) hover:underline" onClick={() => setPicked(undefined)}>Today</button>
          </div>
          <div className="week-days grid grid-cols-7 gap-1 lg:grid-cols-1">
            {week.map((items, index) => {
              const day = addDays(monday, index);
              const label = `${format(day, "EEEE, d MMMM")} · ${items.length} ${items.length === 1 ? "class" : "classes"}`;
              return (
                <button key={index} aria-label={label} title={label} aria-pressed={selected === index}
                  aria-current={index === today ? "date" : undefined}
                  className="group flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-semibold hover:bg-muted aria-pressed:bg-(--record-fill) aria-pressed:text-primary-foreground lg:flex-row lg:justify-between lg:px-3 lg:text-sm"
                  onClick={() => setPicked(index === today ? undefined : index)}>
                  <span className="lg:hidden">{format(day, "EEE")}</span>
                  <span className="hidden lg:inline">{format(day, "EEEE")}</span>
                  <span className="grid size-7 place-items-center rounded-full tabular-nums group-aria-[current=date]:ring-1">{format(day, "d")}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-4 border-t pt-4 text-center text-xs leading-relaxed text-(--record-sub) lg:text-left">
            <strong className="text-card-foreground">{totals.total} {totals.total === 1 ? "class" : "classes"} · {totals.duration}</strong> · {totals.theory} theory · {totals.labs} {totals.labs === 1 ? "lab" : "labs"}
          </p>
        </section>
        <section className="min-w-0 overflow-hidden rounded-3xl liquid-glass text-card-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-5 sm:px-6">
            <div>
              <h2 className="text-xl font-bold">{selected === today ? "Today" : format(date, "EEEE")} · {format(date, "d MMM")}</h2>
              <p className="mt-1 text-sm text-(--record-sub)">{daily.total} {daily.total === 1 ? "class" : "classes"} · {daily.theory} theory · {daily.labs} {daily.labs === 1 ? "lab" : "labs"}</p>
            </div>
            <span className="flex items-center gap-2 text-sm font-semibold"><Clock className="size-4" />{daily.duration}</span>
          </div>
          {selected !== today && focus && (
            <button className="w-full bg-(--tone-2) px-4 py-3 text-left text-sm hover:underline sm:px-6" onClick={() => setPicked(undefined)}>
              <b>{current ? "In progress" : "Up next"} today</b> · <span title={focus.courseTitle}>{focus.courseCode || focus.courseTitle}</span> · {focus.startTime} – {focus.endTime} · {focus.venue || "TBA"}
            </button>
          )}
          {!entries.length ? (
            <p className="p-8 text-center text-(--record-sub)">No classes scheduled for {format(date, "EEEE")}.</p>
          ) : (
            <ol>
              {entries.map((entry, i) => {
                const lab = isLab(entry);
                const matches = attendance.data?.filter(a => a.courseCode === entry.courseCode);
                const record = matches?.find(a => a.slot === entry.slot) ?? matches?.find(a => /lab/i.test(a.courseType) === lab);
                const status = selected < today || (selected === today && minutes(entry.endTime) <= time)
                  ? "Completed" : entry === current ? "In progress" : entry === next ? "Up next" : "Upcoming";
                const isFirst = i === 0;
                const isLast = i === entries.length - 1;
                const lineColor =
                  status === "Completed"
                    ? "text-success"
                    : status === "In progress" || status === "Up next"
                      ? "text-record-ink"
                      : "text-record-sub";

                return (
                  <li
                    key={`${selected}-${i}-${entry.courseCode}`}
                    className={`relative grid grid-cols-[1.25rem_minmax(0,1fr)_2.5rem] sm:grid-cols-[6rem_1.25rem_minmax(0,1fr)_2.5rem] items-start gap-x-3 sm:gap-x-4 px-4 sm:px-5 break-words ${
                      status === "In progress" ? "bg-tone-2" : ""
                    }`}
                  >
                    <div className="col-start-2 sm:col-start-1 flex sm:grid items-baseline gap-2 sm:gap-1 sm:text-right pt-4 sm:pt-6 text-xs sm:text-sm text-record-sub tabular-nums">
                      <strong className="text-sm sm:text-base text-card-foreground">{entry.startTime}</strong>
                      <span><span className="sm:hidden">– </span>{entry.endTime}</span>
                    </div>
                    <div className={`relative row-span-2 sm:row-span-1 col-start-1 sm:col-start-2 self-stretch grid justify-items-center ${lineColor}`} aria-hidden>
                      {!(isFirst && isLast) && (
                        <span
                          className={`absolute w-0.5 bg-divider ${
                            isFirst ? "top-8 bottom-0" : isLast ? "top-0 h-8" : "inset-y-0"
                          }`}
                        />
                      )}
                      <i className={`relative z-10 mt-5 sm:mt-6 grid place-items-center h-4 w-4 rounded-full border-2 ${
                        status === "In progress"
                          ? "bg-primary border-card ring-4 ring-primary/20"
                          : "bg-card border-current"
                      }`}>
                        {status === "Completed" && <Check className="size-2.5" />}
                      </i>
                    </div>
                    <div className={`col-start-2 sm:col-start-3 py-3 sm:py-6 grid grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] items-center gap-3 sm:gap-5 ${
                      i > 0 ? "sm:border-t border-divider" : ""
                    }`}>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                          <span className={lineColor}>{status}</span>
                          <span className="text-record-sub">{[entry.slot, lab ? "Lab" : "Theory"].filter(Boolean).join(" · ")}</span>
                        </div>
                        <h3 className="my-1.5 text-base font-bold tracking-wide sm:text-lg" title={entry.courseTitle}>
                          {entry.courseCode || entry.courseTitle}
                          {entry.courseCode && <span className="sr-only"> · {entry.courseTitle}</span>}
                        </h3>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                          <span className="flex items-center gap-1.5 font-semibold"><MapPin className="size-4 shrink-0" />{entry.venue || "TBA"}</span>
                          <span className="flex items-center gap-1.5 text-record-sub"><User className="size-4 shrink-0" />{entry.faculty || "TBA"}</span>
                        </div>
                      </div>
                      {record ? <ClassAttendance record={record} /> : attendance.loading ? <DesktopSkeleton label="Loading attendance" rows={1} /> : null}
                    </div>
                    <div className="col-start-3 sm:col-start-4 row-start-1 mt-4 sm:mt-5 [&_button]:grid [&_button]:place-items-center [&_button]:p-2.5 [&_button]:rounded-full [&_button]:bg-muted [&_button]:text-record-ink [&_button:hover]:bg-tone-2">
                      <SingleCourseExportModal entry={entry} dayDate={date} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
