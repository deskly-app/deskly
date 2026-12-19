import { useState, useMemo } from "react";
import { Tabs } from "@base-ui/react/tabs";
import { invoke } from "@tauri-apps/api/core";
import { useAuth } from "@/hooks/useAuth";
import type { AssessmentMark, StudentMarkEntry } from "@/lib/features";
import { useOfflineData } from "@/hooks/use-offline-data";
import { ErrorDisplay } from "@/components/error-display";
import { EmptyRecords, AcademicListSkeleton } from "@/components/AcademicRecords";
import { DirectorySearch, Field } from "@/components/StudentDirectory";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function courseId(course: StudentMarkEntry) {
  return [course.classNumber, course.courseCode, course.slot, course.slNo].join("-");
}

function percentage(mark: AssessmentMark) {
  return mark.maxMark > 0 ? (100 * mark.scoredMark / mark.maxMark).toFixed(1) + "%" : "—";
}

function AssessmentDetails({ mark }: { mark: AssessmentMark }) {
  return (
    <div className="p-5 sm:p-7">
      <h3 className="text-lg font-bold">{mark.markTitle}</h3>
      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        {[
          { label: "Raw score", points: mark.scoredMark, max: mark.maxMark },
          { label: "Weighted score", points: mark.weightageMark, max: mark.weightagePercent },
        ].map(({ label, points, max }) => (
          <div key={label}>
            <p className="text-sm text-(--record-sub)">{label}</p>
            <p className="my-2 text-base"><strong className="text-3xl">{points}</strong> / {max}</p>
            {max > 0 && <Progress aria-label={label} value={100 * points / max} className="**:data-[slot=progress-track]:h-2 **:data-[slot=progress-track]:rounded-full" />}
          </div>
        ))}
      </div>
      <dl className="mt-7 grid grid-cols-2 gap-5 border-t pt-5 sm:grid-cols-4">
        <Field label="Percentage" value={percentage(mark)} />
        <Field label="Weight" value={mark.weightagePercent + "%"} />
        <Field label="Class average" value={String(mark.classAverage ?? "")} />
        <Field label="Status" value={mark.status} />
        <Field label="Remarks" value={mark.remark} className="col-span-full" />
      </dl>
    </div>
  );
}

function weightedTotals(marks: AssessmentMark[]) {
  return {
    score: marks.reduce((sum, a) => sum + a.weightageMark, 0),
    weight: marks.reduce((sum, a) => sum + a.weightagePercent, 0),
  };
}

function CourseMarks({ course }: { course: StudentMarkEntry }) {
  const marks = course.assessments ?? [];
  const { score, weight } = weightedTotals(marks);
  const [tab, setTab] = useState("overview");
  const keys = marks.map((mark, i) => [mark.slNo, mark.markTitle, i].join("-"));
  return (
    <section className="lg:sticky lg:top-5 min-w-0 overflow-hidden rounded-3xl liquid-glass text-card-foreground wrap-anywhere tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-5 bg-(--tone-2) p-5 sm:p-7">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-xs font-semibold text-(--record-ink)">{[course.courseCode, course.slot, course.courseType].filter(Boolean).join(" · ")}</p>
          <h2 className="my-2 text-xl font-bold sm:text-2xl">{course.courseTitle}</h2>
          <p className="text-sm text-(--record-sub)">{[course.faculty, course.courseMode, course.courseSystem].filter(Boolean).join(" · ")}</p>
        </div>
        {!!marks.length && (
          <div className="sm:text-right">
            <p className="text-sm font-medium">Weighted marks</p>
            <p className="my-1"><strong className="text-3xl">{score.toFixed(2)}</strong> / 100</p>
            <p className="text-xs text-(--record-sub)">{weight.toFixed(1)}% graded</p>
          </div>
        )}
      </div>
      {!marks.length ? <p className="p-6 text-sm">No marks published yet for this course.</p> : (
        <Tabs.Root value={keys.includes(tab) ? tab : "overview"} onValueChange={value => setTab(String(value))}>
          <Tabs.List aria-label="Assessments" className="flex flex-wrap gap-x-4 border-b px-4 sm:gap-x-5 sm:px-7">
            {["Overview", ...marks.map(a => a.markTitle)].map((title, i) => (
              <Tabs.Tab key={keys[i - 1] ?? "overview"} value={keys[i - 1] ?? "overview"}
                className="min-w-0 border-b-2 border-transparent py-2.5 text-left text-xs font-semibold sm:py-4 sm:text-sm text-(--record-sub) hover:text-foreground aria-selected:border-primary aria-selected:text-(--record-ink)">
                {title || "Assessment " + i}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          <Tabs.Panel value="overview" className="px-3 pb-4 sm:px-5">
            <Table className="table-fixed text-right text-xs sm:text-sm">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-2/5 whitespace-normal">Assessment</TableHead>
                  <TableHead className="text-right whitespace-normal">Raw score</TableHead>
                  <TableHead className="text-right whitespace-normal">Weighted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {marks.map((a, i) => (
                  <TableRow key={keys[i]}>
                    <TableCell className="py-4 text-left whitespace-normal">
                      <button className="text-left font-semibold text-(--record-ink) hover:underline" onClick={() => setTab(keys[i])}>
                        #{a.slNo ?? i + 1} · {a.markTitle}
                      </button>
                    </TableCell>
                    <TableCell className="whitespace-normal">{a.scoredMark} / {a.maxMark}
                      <span className="block text-xs text-(--record-sub)">{percentage(a)}</span>
                    </TableCell>
                    <TableCell className="font-semibold whitespace-normal">{a.weightageMark} / {a.weightagePercent}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-bold">
                  <TableCell colSpan={2} className="py-4 text-left whitespace-normal">Total weighted score</TableCell>
                  <TableCell className="whitespace-normal">{score.toFixed(2)} / {weight.toFixed(1)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </Tabs.Panel>
          {marks.map((mark, i) => (
            <Tabs.Panel key={keys[i]} value={keys[i]}><AssessmentDetails mark={mark} /></Tabs.Panel>
          ))}
        </Tabs.Root>
      )}
    </section>
  );
}

export default function MarksPage() {
  const { isLoggedIn, loading: authLoading } = useAuth();

  const {
    data: dataRaw,
    loading,
    error,
    retry: load,
  } = useOfflineData<StudentMarkEntry[]>({
    cacheKey: "deskly::cache::marks",
    fetcher: async () => {
      return await invoke<{ success: boolean; data?: StudentMarkEntry[]; error?: string }>(
        "marks_get_student_mark_view",
        { semesterSubId: null }
      );
    },
    enabled: isLoggedIn && !authLoading,
  });

  const data = useMemo(() => dataRaw || [], [dataRaw]);
  const [selected, setSelected] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data;
    return data.filter(
      (course) =>
        course.courseCode.toLowerCase().includes(q) ||
        course.courseTitle.toLowerCase().includes(q) ||
        course.faculty.toLowerCase().includes(q)
    );
  }, [data, searchQuery]);

  if (authLoading || (loading && data.length === 0)) {
    return <AcademicListSkeleton page="marks" />;
  }

  if (error && data.length === 0) {
    return (
      <div data-plain className="flex h-full items-center justify-center">
        <ErrorDisplay message={error} onRetry={load} />
      </div>
    );
  }

  const published = data.filter(course => course.assessments?.length);
  const count = published.reduce((sum, course) => sum + course.assessments.length, 0);
  const active = filteredCourses.find(c => courseId(c) === selected) ?? filteredCourses[0];
  return (
    <div className="flex flex-col gap-4 xl:gap-5 min-w-0">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">My Marks</h1>
          <p className="text-xs sm:text-sm text-record-sub mt-1">{published.length} of {data.length} courses with marks · {count} assessments</p>
        </div>
        <DirectorySearch label="Search code, title or faculty" value={searchQuery} onChange={setSearchQuery} />
      </div>
      {error && (
        <div role="alert" className="rounded-2xl bg-card text-card-foreground p-4 shadow-xs text-center text-sm">
          Showing saved marks. {error}{" "}
          <button type="button" onClick={load} className="text-record-ink font-semibold underline cursor-pointer">Retry</button>
        </div>
      )}
      {active ? (
        <div className="grid items-start gap-4 xl:gap-5 lg:grid-cols-[minmax(11rem,16%)_minmax(0,1fr)]">
          <Select value={courseId(active)} onValueChange={setSelected}>
            <SelectTrigger aria-label="Choose course" className="h-auto min-w-0 gap-2 rounded-2xl bg-card py-3 text-left text-sm lg:hidden [&>span]:line-clamp-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-w-[var(--radix-select-trigger-width)] rounded-xl">
              {filteredCourses.map(c => (
                <SelectItem key={courseId(c)} value={courseId(c)}>{c.courseCode}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <nav aria-label="Courses" className="hidden min-w-0 rounded-3xl liquid-glass p-2.5 text-card-foreground lg:block">
            <h2 className="px-3 py-2 text-sm font-semibold text-(--record-sub)">Courses</h2>
            <ul className="space-y-1">
              {filteredCourses.map(course => (
                <li key={courseId(course)}>
                  <button type="button" aria-pressed={course === active} onClick={() => setSelected(courseId(course))}
                    className="w-full rounded-xl px-3 py-3 text-left text-sm font-semibold tracking-wide wrap-anywhere hover:bg-muted aria-pressed:bg-(--record-fill) aria-pressed:text-primary-foreground">
                    {course.courseCode}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <CourseMarks key={courseId(active)} course={active} />
        </div>
      ) : <EmptyRecords label="No marks available this semester." filtered={!!searchQuery} reset={() => setSearchQuery("")} />}
    </div>
  );
}
