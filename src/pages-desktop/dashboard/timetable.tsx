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
    <div className="slot-attendance flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
      <span>Attendance <b>{attendedClasses} / {totalClasses}</b></span>
      {!!totalClasses && (
        <strong className={margin < 0 ? "text-danger-text" : "text-success"}>
          {attendancePercentage}%{hint}
        </strong>
      )}
      <progress aria-label="Attendance" max={100} value={attendancePercentage} data-low={margin < 0} />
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
  const maxClasses = Math.max(1, ...week.map(day => day.length));
  const time = now.getHours() * 60 + now.getMinutes();
  const next = week[today].find(entry => minutes(entry.startTime) > time);
  const current = week[today].find(entry => minutes(entry.startTime) <= time && minutes(entry.endTime) > time);
  const focus = current ?? next;

  return (
    <div className="desk-page records">
      <div className="record-toolbar">
        <div>
          <h1>My Timetable</h1>
          <p className="record-caption">{format(date, "EEEE, d MMMM yyyy")}</p>
        </div>
        {schedule && !empty && <CalendarExportPopover schedule={schedule} weekStartDate={monday} className="schedule-export" />}
      </div>
      {timetable.error && <div role="alert" className="record-note">Showing saved timetable. {timetable.error} <button onClick={timetable.retry}>Retry</button></div>}
      <div className="grid min-w-0 items-start gap-(--gap) lg:grid-cols-[minmax(15rem,23%)_minmax(0,1fr)]">
        <section className="rounded-3xl bg-card p-3 text-card-foreground sm:p-5" aria-label="Weekly overview">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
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
                  className="group grid items-center justify-items-center gap-1 rounded-xl py-2 text-xs hover:bg-muted aria-pressed:bg-(--record-fill) aria-pressed:text-primary-foreground lg:grid-cols-[2.5rem_1fr] lg:gap-x-4 lg:px-3 lg:py-3 lg:text-sm"
                  onClick={() => setPicked(index === today ? undefined : index)}>
                  <span className="lg:hidden">{format(day, "EEE")}</span>
                  <b className="grid aspect-square w-7 place-items-center rounded-full text-base group-aria-[current=date]:ring-1 lg:row-span-2 lg:w-9 lg:text-lg">{format(day, "d")}</b>
                  <span className="hidden w-full items-center justify-between gap-1 lg:flex">
                    <strong>{format(day, "EEEE")}</strong><span className="text-xs">{items.length}<span className="hidden xl:inline"> {items.length === 1 ? "class" : "classes"}</span></span>
                  </span>
                  <span className="h-1 w-3/4 rounded-full bg-current/15 lg:w-full">
                    <span className="block h-full rounded-full bg-primary group-aria-pressed:bg-current" style={{ width: `${100 * items.length / maxClasses}%` }} />
                  </span>
                  <span className="lg:hidden">{items.length}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-4 border-t pt-4 text-center text-xs leading-relaxed text-(--record-sub) lg:text-left">
            <strong className="text-card-foreground">{totals.total} {totals.total === 1 ? "class" : "classes"} · {totals.duration}</strong> · {totals.theory} theory · {totals.labs} {totals.labs === 1 ? "lab" : "labs"}
          </p>
        </section>
        <section className="min-w-0 overflow-hidden rounded-3xl bg-card text-card-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-5 sm:px-6">
            <div>
              <h2 className="text-xl font-bold">{selected === today ? "Today" : format(date, "EEEE")} · {format(date, "d MMM")}</h2>
              <p className="mt-1 text-sm text-(--record-sub)">{daily.total} {daily.total === 1 ? "class" : "classes"} · {daily.theory} theory · {daily.labs} {daily.labs === 1 ? "lab" : "labs"}</p>
            </div>
            <span className="flex items-center gap-2 text-sm font-semibold"><Clock className="size-4" />{daily.duration}</span>
          </div>
          {selected !== today && focus && (
            <button className="w-full bg-(--tone-2) px-4 py-3 text-left text-sm hover:underline sm:px-6" onClick={() => setPicked(undefined)}>
              <b>{current ? "In progress" : "Up next"} today</b> · {focus.courseTitle} · {focus.startTime} – {focus.endTime} · {focus.venue || "TBA"}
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
            return (
              <li className="agenda-entry" data-state={status} key={`${selected}-${i}-${entry.courseCode}`}>
                <div className="agenda-time">
                  <strong>{entry.startTime}</strong>
                  <span>{entry.endTime}</span>
                </div>
                <div className="agenda-line" aria-hidden><i>{status === "Completed" && <Check className="size-3" />}</i></div>
                <div className="agenda-body">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="agenda-status">{status}</span>
                      <span className="text-(--record-sub)">{entry.courseCode} · {entry.slot} · {lab ? "Lab" : "Theory"}</span>
                    </div>
                    <h3 className="my-2 text-base font-bold sm:text-lg">{entry.courseTitle}</h3>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                      <span className="flex items-center gap-1.5 font-semibold"><MapPin className="size-4 shrink-0" />{entry.venue || "TBA"}</span>
                      <span className="flex items-center gap-1.5 text-(--record-sub)"><User className="size-4 shrink-0" />{entry.faculty || "TBA"}</span>
                    </div>
                  </div>
                  {record ? <ClassAttendance record={record} /> : attendance.loading ? <DesktopSkeleton label="Loading attendance" rows={1} /> : null}
                </div>
                <div className="agenda-export"><SingleCourseExportModal entry={entry} dayDate={date} /></div>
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
