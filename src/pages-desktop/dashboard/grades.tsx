import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getGradesHistory, StudentHistoryData } from "@/lib/features";
import { useOfflineData } from "@/hooks/use-offline-data";

import { ErrorDisplay } from "@/components/error-display";
import { EmptyRecords, RecordSearch, RecordsSkeleton } from "@/components/AcademicRecords";
import { Award, BookOpen, Bookmark } from "lucide-react";

export default function GradesPage() {
  const { isLoggedIn, loading: authLoading } = useAuth();

  const {
    data,
    loading,
    error,
    retry: load,
  } = useOfflineData<StudentHistoryData>({
    cacheKey: "deskly::cache::grades",
    fetcher: getGradesHistory,
    enabled: isLoggedIn && !authLoading,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGradeFilter, setSelectedGradeFilter] = useState("ALL");

  const totalSubjects = data?.grades?.length ?? 0;
  const totalCredits = data?.cgpa?.creditsEarned ?? "—";
  const cgpaVal = data?.cgpa?.cgpa ?? "—";

  const gradeCounts = useMemo(() => {
    const counts: Record<string, number> = {
      S: 0,
      A: 0,
      B: 0,
      C: 0,
      D: 0,
      E: 0,
      F: 0,
      P: 0,
      N: 0,
    };
    for (const item of data?.grades ?? []) {
      const grade = item.grade.trim().toUpperCase() || "—";
      counts[grade] = (counts[grade] ?? 0) + 1;
    }
    return counts;
  }, [data]);

  const filteredGrades = useMemo(() => {
    if (!data?.grades) return [];
    return data.grades.filter((g) => {
      const matchesSearch =
        g.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.courseTitle.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesGrade =
        selectedGradeFilter === "ALL" ||
        (g.grade.trim().toUpperCase() || "—") === selectedGradeFilter;
      return matchesSearch && matchesGrade;
    });
  }, [data, searchQuery, selectedGradeFilter]);

  if (authLoading || (loading && !data)) {
    return <RecordsSkeleton page="grades" metrics={3} />;
  }

  if (error && !data) {
    return (
      <div className="flex h-full items-center justify-center">
        <ErrorDisplay message={error} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {error && (
        <div className="flex items-center justify-between p-3 bg-destructive/10 border border-destructive/20 text-danger-text text-xs rounded-xl gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-destructive shrink-0" />
            <span className="truncate">Sync failed: {error} (Viewing cached data)</span>
          </div>
          <button
            type="button"
            onClick={load}
            className="text-xs uppercase font-bold tracking-wider hover:underline focus:outline-none shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">
          My Grades
        </h1>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <RecordSearch value={searchQuery} onChange={setSearchQuery} />
        </div>
      </div>

      <dl
        className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4"
        aria-label="Academic summary"
      >
        <div className="flex items-center justify-between flex-wrap gap-2 p-4 sm:p-5 rounded-2xl bg-tone-1">
          <dt className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
            <BookOpen className="w-4 h-4 shrink-0" />
            Subjects
          </dt>
          <dd className="text-2xl sm:text-3xl font-bold leading-none tracking-tight tabular-nums">
            {totalSubjects}
          </dd>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-2 p-4 sm:p-5 rounded-2xl bg-tone-2">
          <dt className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
            <Bookmark className="w-4 h-4 shrink-0" />
            Credits earned
          </dt>
          <dd className="text-2xl sm:text-3xl font-bold leading-none tracking-tight tabular-nums">
            {totalCredits}
          </dd>
        </div>
        <div className="col-span-2 md:col-span-1 flex items-center justify-between flex-wrap gap-2 p-4 sm:p-5 rounded-2xl bg-tone-3">
          <dt className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
            <Award className="w-4 h-4 shrink-0" />
            CGPA
          </dt>
          <dd className="text-2xl sm:text-3xl font-bold leading-none tracking-tight tabular-nums">
            {cgpaVal}
          </dd>
        </div>
      </dl>

      <div
        className="grid grid-cols-5 lg:grid-cols-10 gap-1.5 rounded-2xl p-2 liquid-glass"
        role="group"
        aria-label="Filter by grade"
      >
        {Object.entries({ ALL: totalSubjects, ...gradeCounts }).map(([grade, count]) => {
          const active = selectedGradeFilter === grade;
          return (
            <button
              key={grade}
              type="button"
              aria-pressed={active}
              disabled={!count && grade !== "ALL"}
              onClick={() => setSelectedGradeFilter(grade)}
              className={`flex items-center justify-center gap-1.5 py-2 px-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                active
                  ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                  : "text-foreground hover:bg-hover-surface"
              }`}
            >
              <span>{grade === "ALL" ? "All" : grade}</span>
              <span
                className={`text-[11px] font-medium px-1.5 py-0.5 rounded-full tabular-nums ${
                  active
                    ? "bg-primary-foreground/15 text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {filteredGrades.length ? (
        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          aria-label="Grade history"
          role="list"
        >
          {filteredGrades.map((item, index) => {
            const grade = item.grade.trim().toUpperCase() || "—";
            const badgeCls =
              grade === "S" || grade === "A"
                ? "bg-tone-2 text-primary"
                : grade === "E" || grade === "F"
                  ? "bg-destructive/10 text-danger-text"
                  : "bg-muted text-foreground";

            return (
              <article
                className="flex flex-col gap-3 min-w-0 break-words rounded-2xl liquid-glass text-card-foreground p-4 sm:p-5 text-sm tabular-nums"
                role="listitem"
                key={`${item.courseCode}-${item.slNo ?? index}`}
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2 text-xs font-medium text-record-sub">
                      <span>#{item.slNo ?? index + 1}</span>
                      <strong className="text-record-ink font-bold tracking-wide">
                        {item.courseCode}
                      </strong>
                      {item.courseType && (
                        <span className="px-2 py-0.5 rounded-lg bg-muted text-muted-foreground">
                          {item.courseType}
                        </span>
                      )}
                    </div>
                    <h2 className="text-balance font-bold text-base leading-snug tracking-tight my-1.5 text-card-foreground">
                      {item.courseTitle}
                    </h2>
                    <p className="text-xs text-record-sub font-medium">{item.courseDistribution}</p>
                  </div>
                  <div
                    className={`grid place-items-center w-12 h-12 rounded-xl text-2xl font-bold shrink-0 ${badgeCls}`}
                  >
                    <span className="sr-only">Grade </span>
                    {grade}
                  </div>
                </div>
                <dl className="flex items-baseline justify-between flex-wrap gap-3 mt-auto border-t border-divider pt-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Credits</dt>
                    <dd className="font-semibold mt-0.5">{item.credits}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Exam month</dt>
                    <dd className="font-semibold mt-0.5">{item.examMonth || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Result declared</dt>
                    <dd className="font-semibold mt-0.5">{item.resultDeclared || "—"}</dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyRecords
          label="No grade records yet."
          filtered={!!searchQuery || selectedGradeFilter !== "ALL"}
          reset={() => {
            setSearchQuery("");
            setSelectedGradeFilter("ALL");
          }}
        />
      )}
    </div>
  );
}
