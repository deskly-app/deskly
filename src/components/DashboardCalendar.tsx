import { DesktopSkeleton } from "@/components/DesktopSkeleton";
import { useEffect, useRef, useState } from "react";
import {
  closestTo, format, getDaysInMonth, isBefore, isSameDay, isSameMonth,
  isValid, parse, setDate, startOfDay, startOfMonth,
} from "date-fns";
import { ArrowUpRight, CalendarCheck, Check, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { useOfflineData, type UseOfflineDataResult } from "@/hooks/use-offline-data";
import { parseTime } from "@/lib/calendar-export-utils";
import { authGetSemester } from "@/lib/tauri-auth";
import {
  getAcademicCalendarOptions, getAcademicCalendarView, getTimetableWeekly,
  type CalendarMonthOption, type ScheduleEntry, type WeeklySchedule,
} from "@/lib/features";

const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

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

export function DashboardCalendar({ today }: { today: Date }) {
  const [semester, setSemester] = useState<string>();
  useEffect(() => {
    authGetSemester().then(active => setSemester(active?.id || "default"))
      .catch(() => setSemester("default"));
  }, []);

  return (
    <aside className="desk-panel desk-calendar">
      {semester ? <SemesterSchedule semester={semester} today={today} /> : <DesktopSkeleton label="Loading calendar" rows={6}/>}
      <Link className="desk-full" to="/dashboard/timetable">Full timetable <ArrowUpRight size="1.3em"/></Link>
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
    transform: week => {
      // Class reminders read the shared weekly cache.
      try { localStorage.setItem("deskly::cache::timetable", JSON.stringify(week)); } catch {}
      return week;
    },
  });

  const months = semesterMonths(options.data ?? []);
  const current = months.find(month => isSameMonth(month.first, today));
  const selected = months.find(month => month.value === chosenMonth)
    ?? current ?? months.find(month => month.first > today) ?? months[months.length - 1];
  const index = months.indexOf(selected);
  if (!selected) {
    return <div className="desk-agenda">
      <h2>Semester calendar</h2>
      {options.loading ? <DesktopSkeleton label="Loading dates" rows={6}/> : <>
        <p>{options.error ? "Calendar unavailable." : "No semester dates available."}</p>
        <button onClick={options.retry}>Retry</button>
      </>}
    </div>;
  }

  return <>
    <div className="desk-row">
      <h2>{format(selected.first, "MMMM yyyy")}</h2>
      <button aria-label="Previous month" disabled={index === 0}
        onClick={() => setChosenMonth(months[index - 1].value)}><ChevronLeft size="1.3em"/></button>
      <button aria-label="Next month" disabled={index === months.length - 1}
        onClick={() => setChosenMonth(months[index + 1].value)}><ChevronRight size="1.3em"/></button>
    </div>
    {options.isStale && <button onClick={options.retry}>Saved semester dates · Retry</button>}
    <MonthSchedule key={selected.value} cache={cache} month={selected} today={today}
      timetable={timetable} onTodayAvailable={setHasToday}
      returnToday={current && hasToday ? () => setChosenMonth(undefined) : undefined} />
  </>;
}

type MonthProps = {
  cache: string;
  month: Month;
  today: Date;
  timetable: UseOfflineDataResult<WeeklySchedule>;
  onTodayAvailable: (available: boolean) => void;
  returnToday?: () => void;
};

function MonthSchedule({ cache, month, today, timetable, onTodayAvailable, returnToday }: MonthProps) {
  const [picked, setPicked] = useState<number>();
  const calendar = useOfflineData({
    cacheKey: `${cache}::${month.value}`,
    fetcher: () => getAcademicCalendarView(month.value),
  });
  const count = getDaysInMonth(month.first);
  const available = new Set(calendar.data?.days.map(day => day.date));
  const days = Array.from({ length: count }, (_, i) => setDate(month.first, i + 1))
    .filter(day => available.has(day.getDate()));
  const includesToday = available.has(today.getDate());
  const thisMonth = isSameMonth(month.first, today);
  useEffect(() => {
    if (thisMonth) onTodayAvailable(includesToday);
  }, [thisMonth, includesToday, onTodayAvailable]);

  const date = days.find(day => day.getDate() === picked) ?? closestTo(today, days);
  if (!date) {
    return <div className="desk-agenda">
      {calendar.loading ? <DesktopSkeleton label="Loading dates" rows={6}/> : <>
        <p>{calendar.error ? "Calendar unavailable." : "No dates available this month."}</p>
        <button onClick={calendar.retry}>Retry</button>
      </>}
    </div>;
  }

  const classes = timetable.data?.[weekdays[date.getDay()]] ?? [];
  return <>
    {calendar.isStale && <button onClick={calendar.retry}>Saved dates · Retry</button>}
    <div className="desk-days">
      {weekdays.map(day => <strong key={day}>{day.slice(0, 2)}</strong>)}
      {days.map(day => (
        <button key={day.getDate()}
          style={{
            gridColumnStart: day.getDay() + 1,
            gridRowStart: 2 + Math.floor((month.first.getDay() + day.getDate() - 1) / 7),
          }}
          aria-label={format(day, "EEEE, MMMM d, yyyy")} aria-pressed={isSameDay(day, date)}
          aria-current={isSameDay(day, today) ? "date" : undefined}
          onClick={() => setPicked(isSameDay(day, today) ? undefined : day.getDate())}>
          {day.getDate()}
        </button>
      ))}
    </div>
    <div className="desk-row desk-date">
      <h2>{isSameDay(date, today) ? "Today’s classes" : format(date, "EEE, d MMM")}</h2>
      {!!classes.length && <span>{classes.length}</span>}
      {!isSameDay(date, today) && returnToday &&
        <button onClick={() => { setPicked(undefined); returnToday(); }}>Today</button>}
    </div>
    {timetable.isStale && <button onClick={timetable.retry}>Saved timetable · Retry sync</button>}
    {timetable.error ? <button onClick={timetable.retry}>Timetable unavailable. Retry</button>
      : timetable.loading ? <DesktopSkeleton label="Loading classes"/>
      : <Timeline key={date.getTime()} date={date} today={today} classes={classes} />}
  </>;
}

function minutes(time: string) {
  const { hours, minutes } = parseTime(time);
  return hours * 60 + minutes;
}

function currentMinute() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function Timeline({ date, today, classes }: { date: Date; today: Date; classes: ScheduleEntry[] }) {
  const [now, setNow] = useState(currentMinute);
  const agenda = useRef<HTMLDivElement>(null);
  const isToday = isSameDay(date, today);
  const next = isToday ? classes.findIndex(entry => minutes(entry.startTime) > now) : -1;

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
    <div ref={agenda} className="desk-agenda" aria-live="polite">
      {!classes.length && (
        <div className="desk-free">
          <CalendarCheck size="1.8em" strokeWidth={1.5} />
          <p>No classes scheduled for {format(date, "EEEE")}.</p>
        </div>
      )}
      {classes.map((entry, index) => {
        const finished = isBefore(date, today) || (isToday && minutes(entry.endTime) <= now);
        const live = isToday && !finished && minutes(entry.startTime) <= now;
        const state = finished ? "Completed" : live ? "Now" : index === next ? "Up next" : "Upcoming";
        return (
          <article className="desk-class" data-state={state} key={index}>
            <span className="desk-marker" aria-hidden="true">{finished && <Check size="1em" strokeWidth={3}/>}</span>
            <div className="desk-session">
              <div className="desk-times">
                <span><time>{entry.startTime}</time> – <time>{entry.endTime}</time></span>
                <strong className={state === "Upcoming" ? "sr-only" : undefined}>{state}</strong>
              </div>
              <h3>{entry.courseTitle || entry.courseCode}</h3>
              {entry.venue && <small><MapPin size="1em" />{entry.venue}</small>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
