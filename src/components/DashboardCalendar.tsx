import { DesktopSkeleton } from "@/components/DesktopSkeleton";
import { useEffect, useRef, useState } from "react";
import {
  closestTo,
  format,
  getDaysInMonth,
  isBefore,
  isSameDay,
  isSameMonth,
  isValid,
  parse,
  setDate,
  startOfDay,
  startOfMonth,
} from "date-fns";
import { ArrowUpRight, CalendarCheck, Check, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { useOfflineData, type UseOfflineDataResult } from "@/hooks/use-offline-data";
import { parseTime } from "@/lib/calendar-export-utils";
import { authGetSemester } from "@/lib/tauri-auth";
import {
  getAcademicCalendarOptions,
  getAcademicCalendarView,
  getTimetableWeekly,
  type CalendarMonthOption,
  type ScheduleEntry,
  type WeeklySchedule,
} from "@/lib/features";

const weekdays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export function useToday() {
  const [today, setToday] = useState(() => startOfDay(new Date()));
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      if (!isSameDay(now, today)) setToday(startOfDay(now));
    }, 30000);
    return () => clearInterval(timer);
  }, [today]);
  return today;
}

type Month = { first: Date; value: string };

function semesterMonths(options: CalendarMonthOption[]) {
  const months = new Map<number, Month>();
  for (const { dateValue } of options) {
    if (!dateValue) continue;
    const pattern = dateValue.split("-").length === 2 ? "MM-yyyy" : "dd-MMM-yyyy";
    const first = startOfMonth(parse(dateValue.trim(), pattern, new Date()));
    if (isValid(first)) months.set(first.getTime(), { first, value: dateValue });
  }
  return [...months.values()].sort((a, b) => a.first.getTime() - b.first.getTime());
}

export function DashboardCalendar({
  today,
  className = "",
}: {
  today: Date;
  className?: string;
}) {
  const [semester, setSemester] = useState<string>();
  useEffect(() => {
    authGetSemester()
      .then((active) => setSemester(active?.id || "default"))
      .catch(() => setSemester("default"));
  }, []);

  return (
    <aside
      className={`rounded-2xl liquid-glass text-card-foreground p-4 sm:p-5 lg:p-6 min-w-0 flex flex-col ${className}`}
    >
      {semester ? (
        <SemesterSchedule semester={semester} today={today} />
      ) : (
        <DesktopSkeleton className="flex-1" label="Loading calendar" rows={6} />
      )}
      <Link
        className="mt-3.5 px-4 py-3 rounded-2xl bg-primary text-primary-foreground hover:bg-primary-hover flex items-center justify-between gap-2 text-xs font-semibold transition-colors"
        to="/dashboard/timetable"
      >
        Full timetable <ArrowUpRight className="w-4 h-4 shrink-0" />
      </Link>
    </aside>
  );
}

function SemesterSchedule({ semester, today }: { semester: string; today: Date }) {
  const [chosenMonth, setChosenMonth] = useState<string>();
  const [hasToday, setHasToday] = useState(false);
  const cache = `deskly::cache::schedule::${semester}`;
  const options = useOfflineData({
    cacheKey: `${cache}::months`,
    fetcher: getAcademicCalendarOptions,
  });
  const timetable = useOfflineData({
    cacheKey: `${cache}::week`,
    fetcher: () => getTimetableWeekly(semester === "default" ? undefined : semester),
    transform: (week) => {
      try {
        localStorage.setItem("deskly::cache::timetable", JSON.stringify(week));
      } catch {}
      return week;
    },
  });

  const months = semesterMonths(options.data ?? []);
  const current = months.find((month) => isSameMonth(month.first, today));
  const selected =
    months.find((month) => month.value === chosenMonth) ??
    current ??
    months.find((month) => month.first > today) ??
    months[months.length - 1];
  const index = months.indexOf(selected);

  if (!selected) {
    return (
      <div className="flex-1 min-h-24 overflow-auto">
        <h2 className="font-semibold text-base sm:text-lg tracking-tight">Semester calendar</h2>
        {options.loading ? (
          <DesktopSkeleton label="Loading dates" rows={6} />
        ) : (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-muted-foreground">
              {options.error ? "Calendar unavailable." : "No semester dates available."}
            </p>
            <button
              type="button"
              onClick={options.retry}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2 min-w-0">
        <h2 className="font-semibold text-sm sm:text-base tracking-tight mr-auto truncate whitespace-nowrap">
          {format(selected.first, "MMMM yyyy")}
        </h2>
        <button
          type="button"
          aria-label="Previous month"
          disabled={index === 0}
          onClick={() => setChosenMonth(months[index - 1].value)}
          className="p-1.5 rounded-full hover:bg-hover-surface disabled:opacity-30 disabled:cursor-default transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Next month"
          disabled={index === months.length - 1}
          onClick={() => setChosenMonth(months[index + 1].value)}
          className="p-1.5 rounded-full hover:bg-hover-surface disabled:opacity-30 disabled:cursor-default transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      {options.isStale && (
        <button
          type="button"
          onClick={options.retry}
          className="mt-1 text-left text-xs font-semibold text-primary hover:underline cursor-pointer"
        >
          Saved semester dates · Retry
        </button>
      )}
      <MonthSchedule
        key={selected.value}
        cache={cache}
        month={selected}
        today={today}
        timetable={timetable}
        onTodayAvailable={setHasToday}
        returnToday={current && hasToday ? () => setChosenMonth(undefined) : undefined}
      />
    </>
  );
}

type MonthProps = {
  cache: string;
  month: Month;
  today: Date;
  timetable: UseOfflineDataResult<WeeklySchedule>;
  onTodayAvailable: (available: boolean) => void;
  returnToday?: () => void;
};

function MonthSchedule({
  cache,
  month,
  today,
  timetable,
  onTodayAvailable,
  returnToday,
}: MonthProps) {
  const [picked, setPicked] = useState<number>();
  const calendar = useOfflineData({
    cacheKey: `${cache}::${month.value}`,
    fetcher: () => getAcademicCalendarView(month.value),
  });
  const count = getDaysInMonth(month.first);
  const available = new Set(calendar.data?.days.map((day) => day.date));
  const days = Array.from({ length: count }, (_, i) => setDate(month.first, i + 1)).filter((day) =>
    available.has(day.getDate())
  );
  const includesToday = available.has(today.getDate());
  const thisMonth = isSameMonth(month.first, today);
  useEffect(() => {
    if (thisMonth) onTodayAvailable(includesToday);
  }, [thisMonth, includesToday, onTodayAvailable]);

  const date = days.find((day) => day.getDate() === picked) ?? closestTo(today, days);
  if (!date) {
    return (
      <div className="flex-1 min-h-24 overflow-auto mt-3">
        {calendar.loading ? (
          <DesktopSkeleton label="Loading dates" rows={6} />
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              {calendar.error ? "Calendar unavailable." : "No dates available this month."}
            </p>
            <button
              type="button"
              onClick={calendar.retry}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </div>
    );
  }

  const classes = timetable.data?.[weekdays[date.getDay()]] ?? [];
  return (
    <>
      {calendar.isStale && (
        <button
          type="button"
          onClick={calendar.retry}
          className="mt-1 text-left text-xs font-semibold text-primary hover:underline cursor-pointer"
        >
          Saved dates · Retry
        </button>
      )}
      <div className="grid grid-cols-7 justify-items-center my-3.5 gap-y-1 text-xs">
        {weekdays.map((day) => (
          <strong key={day} className="capitalize font-semibold mb-1 text-muted-foreground">
            {day.slice(0, 2)}
          </strong>
        ))}
        {days.map((day) => {
          const isSelected = isSameDay(day, date);
          const isCurrent = isSameDay(day, today);
          return (
            <button
              key={day.getDate()}
              type="button"
              style={{
                gridColumnStart: day.getDay() + 1,
                gridRowStart: 2 + Math.floor((month.first.getDay() + day.getDate() - 1) / 7),
              }}
              aria-label={format(day, "EEEE, MMMM d, yyyy")}
              aria-pressed={isSelected}
              aria-current={isCurrent ? "date" : undefined}
              onClick={() => setPicked(isSameDay(day, today) ? undefined : day.getDate())}
              className={`w-full max-w-8 aspect-square rounded-full grid place-items-center tabular-nums transition-colors cursor-pointer ${
                isSelected
                  ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                  : isCurrent
                    ? "ring-1 ring-inset ring-primary hover:bg-hover-surface"
                    : "hover:bg-hover-surface text-card-foreground"
              }`}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-divider pt-3.5 mb-2.5">
        <h2 className="font-semibold text-sm sm:text-base tracking-tight">
          {isSameDay(date, today) ? "Today’s classes" : format(date, "EEE, d MMM")}
        </h2>
        {!!classes.length && (
          <span className="mr-auto px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs font-semibold tabular-nums">
            {classes.length}
          </span>
        )}
        {!isSameDay(date, today) && returnToday && (
          <button
            type="button"
            onClick={() => {
              setPicked(undefined);
              returnToday();
            }}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            Today
          </button>
        )}
      </div>

      {timetable.isStale && (
        <button
          type="button"
          onClick={timetable.retry}
          className="mb-2 text-left text-xs font-semibold text-primary hover:underline cursor-pointer"
        >
          Saved timetable · Retry sync
        </button>
      )}
      {timetable.error ? (
        <button
          type="button"
          onClick={timetable.retry}
          className="text-left text-xs font-semibold text-primary hover:underline cursor-pointer"
        >
          Timetable unavailable. Retry
        </button>
      ) : timetable.loading ? (
        <DesktopSkeleton label="Loading classes" />
      ) : (
        <Timeline key={date.getTime()} date={date} today={today} classes={classes} />
      )}
    </>
  );
}

function minutes(time: string) {
  const { hours, minutes } = parseTime(time);
  return hours * 60 + minutes;
}

function currentMinute() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function Timeline({
  date,
  today,
  classes,
}: {
  date: Date;
  today: Date;
  classes: ScheduleEntry[];
}) {
  const [now, setNow] = useState(currentMinute);
  const agenda = useRef<HTMLDivElement>(null);
  const isToday = isSameDay(date, today);
  const next = isToday ? classes.findIndex((entry) => minutes(entry.startTime) > now) : -1;

  useEffect(() => {
    if (!isToday) return;
    setNow(currentMinute());
    const timer = setInterval(() => setNow(currentMinute()), 15000);
    return () => clearInterval(timer);
  }, [isToday]);

  useEffect(() => {
    const list = agenda.current;
    const target = list?.querySelector<HTMLElement>('[data-state="Now"], [data-state="Up next"]');
    if (list && target && target.offsetTop + target.offsetHeight > list.clientHeight) {
      list.scrollTop = target.offsetTop;
    }
  }, [classes]);

  return (
    <div
      ref={agenda}
      className="relative flex-1 min-h-32 lg:basis-0 overflow-auto custom-scrollbar pr-0.5"
      aria-live="polite"
    >
      {!classes.length && (
        <div className="grid justify-items-center text-center gap-1.5 py-5 px-3 rounded-2xl bg-muted text-primary">
          <CalendarCheck className="w-6 h-6 stroke-[1.5]" />
          <p className="text-xs text-muted-foreground">
            No classes scheduled for {format(date, "EEEE")}.
          </p>
        </div>
      )}
      {classes.map((entry, index) => {
        const finished = isBefore(date, today) || (isToday && minutes(entry.endTime) <= now);
        const live = isToday && !finished && minutes(entry.startTime) <= now;
        const state = finished
          ? "Completed"
          : live
            ? "Now"
            : index === next
              ? "Up next"
              : "Upcoming";

        const isLast = index === classes.length - 1;
        const markerCls = finished
          ? "bg-success text-primary-foreground"
          : live
            ? "bg-chart-3 text-primary-foreground ring-2 ring-tone-4"
            : state === "Up next"
              ? "bg-primary text-primary-foreground"
              : "bg-muted-foreground border-2 border-card";
        const surfaceCls =
          live ? "bg-tone-4" : state === "Up next" ? "bg-tone-2" : "bg-muted";
        const statusCls = finished
          ? "text-success"
          : live
            ? "text-warning"
            : state === "Up next"
              ? "text-primary"
              : "text-muted-foreground";

        return (
          <article
            data-state={state}
            key={index}
            className={`relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 items-start text-xs ${
              isLast ? "" : "pb-2.5"
            }`}
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute top-5 -bottom-2 left-[7px] w-0.5 ${
                  finished ? "bg-success/40" : "bg-muted"
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 mt-2.5 w-4 h-4 rounded-full grid place-items-center ring-2 ring-card ${markerCls}`}
            >
              {finished && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <div className={`grid gap-1 p-3 rounded-2xl break-words ${surfaceCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold text-muted-foreground tabular-nums">
                <span className="whitespace-nowrap">
                  <time>{entry.startTime}</time> – <time>{entry.endTime}</time>
                </span>
                <strong className={state === "Upcoming" ? "sr-only" : `font-bold ${statusCls}`}>
                  {state}
                </strong>
              </div>
              <h3
                className={`text-[13px] font-semibold leading-snug tracking-tight ${
                  finished ? "text-muted-foreground" : "text-foreground"
                }`}
              >
                {entry.courseTitle || entry.courseCode}
              </h3>
              {entry.venue && (
                <small className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {entry.venue}
                </small>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
