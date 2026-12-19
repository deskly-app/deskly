import { useState, useMemo } from "react";
import { BookOpen, Check, Clock3, FlaskConical, Layers3 } from "lucide-react";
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

function CourseOption({ course, active, onSelect }: {
  course: StudentMarkEntry;
  active: boolean;
  onSelect: () => void;
}) {
  const marks = course.assessments ?? [];
  const { score, weight } = weightedTotals(marks);
  const lab = /lab|practical/i.test(course.courseType) || /^L\d/i.test(course.slot);
  const Icon = lab ? FlaskConical : BookOpen;
  return (
    <button type="button" aria-pressed={active} onClick={onSelect}
      className="group flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-muted/70 aria-pressed:bg-(--tone-2) aria-pressed:ring-1 aria-pressed:ring-primary/25 xl:p-4">
      <span title={course.courseType} className={`grid size-10 shrink-0 place-items-center rounded-xl text-card-foreground group-aria-pressed:bg-(--record-fill) group-aria-pressed:text-primary-foreground ${lab ? "bg-(--tone-3)" : "bg-(--tone-1)"}`}>
        <Icon aria-hidden className="size-5" />
        <span className="sr-only">{course.courseType}</span>
      </span>
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span className="flex items-center justify-between gap-1 text-xs font-medium text-(--record-sub)">
          <span>{course.courseCode}{course.slot && " · " + course.slot}</span>
          {active && <Check className="size-4 shrink-0 text-(--record-ink)" strokeWidth={3} />}
        </span>
        <strong className="mt-1 block text-sm leading-snug group-aria-pressed:text-(--record-ink)">{course.courseTitle}</strong>
        {marks.length ? (
          <span className="mt-2.5 block">
            <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs text-(--record-sub)">
              <span>{marks.length} {marks.length === 1 ? "assessment" : "assessments"}</span>
              {weight > 0 && (
                <span className="tabular-nums">
                  <span className="sr-only">Weighted score on graded work </span>
                  <b className="text-card-foreground">{Number(score.toFixed(2))}</b> / {Number(weight.toFixed(2))}
                </span>
              )}
            </span>
            {weight > 0 && (
              <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-foreground/10">
                <span className="block h-full rounded-full bg-primary/60 group-aria-pressed:bg-primary"
                  style={{ width: Math.min(100, Math.max(0, 100 * score / weight)) + "%" }} />
              </span>
            )}
          </span>
        ) : (
          <span className="mt-2 flex items-center gap-1.5 text-xs text-(--record-sub)"><Clock3 className="size-3.5" />Awaiting marks</span>
        )}
      </span>
    </button>
  );
}

function CourseMarks({ course }: { course: StudentMarkEntry }) {
  const marks = course.assessments ?? [];
  const { score, weight } = weightedTotals(marks);
  const [tab, setTab] = useState("overview");
  const keys = marks.map((mark, i) => [mark.slNo, mark.markTitle, i].join("-"));
  return (
    <section className="lg:sticky lg:top-5 min-w-0 overflow-hidden rounded-3xl bg-card text-card-foreground wrap-anywhere tabular-nums">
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
    <div className="desk-page records">
      <div className="record-toolbar">
        <div>
          <h1>My Marks</h1>
          <p className="record-caption">{published.length} of {data.length} courses with marks · {count} assessments</p>
        </div>
        <DirectorySearch label="Search code, title or faculty" value={searchQuery} onChange={setSearchQuery} />
      </div>
      {error && <div role="alert" className="record-note">Showing saved marks. {error} <button onClick={load}>Retry</button></div>}
      {active ? (
        <div className="grid items-start gap-(--gap) lg:grid-cols-[minmax(20rem,30%)_minmax(0,1fr)]">
          <Select value={courseId(active)} onValueChange={setSelected}>
            <SelectTrigger aria-label="Choose course" className="h-auto min-w-0 gap-2 rounded-2xl bg-card py-3 text-left text-sm lg:hidden [&>span]:line-clamp-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-w-[var(--radix-select-trigger-width)] rounded-xl">
              {filteredCourses.map(c => (
                <SelectItem key={courseId(c)} value={courseId(c)}>{c.courseCode} · {c.courseTitle} · {c.slot}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <nav aria-label="Courses" className="hidden min-w-0 rounded-3xl bg-card text-card-foreground lg:block">
            <div className="flex items-center gap-2.5 border-b px-5 py-4">
              <Layers3 className="size-5 text-(--record-ink)" />
              <h2 className="text-base font-bold">Courses</h2>
              <span className="ml-auto rounded-full bg-muted px-2.5 py-1 text-xs font-semibold tabular-nums">{filteredCourses.length}</span>
            </div>
            <div className="space-y-1 p-2.5">
              {filteredCourses.map(course => (
                <CourseOption key={courseId(course)} course={course} active={course === active}
                  onSelect={() => setSelected(courseId(course))} />
              ))}
            </div>
          </nav>
          <CourseMarks key={courseId(active)} course={active} />
        </div>
      ) : <EmptyRecords label="No marks available this semester." filtered={!!searchQuery} reset={() => setSearchQuery("")} />}
    </div>
  );
}
