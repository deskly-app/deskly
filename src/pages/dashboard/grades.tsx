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
      S: 0, A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, P: 0, N: 0,
    };
    for (const item of data?.grades ?? []) {
      const grade = item.grade.trim().toUpperCase() || "—";
      counts[grade] = (counts[grade] ?? 0) + 1;
    }
    return counts;
  }, [data]);

  // Filtered grades list
  const filteredGrades = useMemo(() => {
    if (!data?.grades) return [];
    return data.grades.filter((g) => {
      const matchesSearch =
        g.courseCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.courseTitle.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesGrade =
        selectedGradeFilter === "ALL" || (g.grade.trim().toUpperCase() || "—") === selectedGradeFilter;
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
    <div className="desk-page records">
      {error && (
        <div className="flex items-center justify-between p-3 bg-destructive/10 border border-destructive/20 text-danger-text text-xs rounded-md gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-destructive animate-pulse shrink-0" />
            <span className="truncate">Sync failed: {error} (Viewing cached data)</span>
          </div>
          <button
            onClick={load}
            className="text-xs uppercase font-bold tracking-wider hover:underline focus:outline-none shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <div className="record-toolbar">
        <h1>My Grades</h1>
        <div className="record-tools">
          <RecordSearch value={searchQuery} onChange={setSearchQuery} />
        </div>
      </div>

      <dl className="record-summary grades-summary" aria-label="Academic summary">
        <div><dt><BookOpen />Subjects</dt><dd>{totalSubjects}</dd></div>
        <div><dt><Bookmark />Credits earned</dt><dd>{totalCredits}</dd></div>
        <div><dt><Award />CGPA</dt><dd>{cgpaVal}</dd></div>
      </dl>

      <div className="grade-filters" role="group" aria-label="Filter by grade">
        {Object.entries({ ALL: totalSubjects, ...gradeCounts }).map(([grade, count]) => (
          <button key={grade} aria-pressed={selectedGradeFilter === grade}
            disabled={!count && grade !== "ALL"}
            onClick={() => setSelectedGradeFilter(grade)}>
            {grade === "ALL" ? "All" : grade} <span>{count}</span>
          </button>
        ))}
      </div>

      {filteredGrades.length ? (
        <div className="record-grid" aria-label="Grade history" role="list">
          {filteredGrades.map((item, index) => {
            const grade = item.grade.trim().toUpperCase() || "—";
            return (
              <article className="record-card" role="listitem" key={`${item.courseCode}-${item.slNo ?? index}`}>
                <div className="record-body">
                  <div>
                    <div className="record-code">
                      #{item.slNo ?? index + 1} <strong>{item.courseCode}</strong>
                      {item.courseType && <span>{item.courseType}</span>}
                    </div>
                    <h2>{item.courseTitle}</h2>
                    <p>{item.courseDistribution}</p>
                  </div>
                  <div className="grade-badge" data-grade={grade}>
                    <span className="sr-only">Grade </span>{grade}
                  </div>
                </div>
                <dl className="record-details">
                  <div><dt>Credits</dt><dd>{item.credits}</dd></div>
                  <div><dt>Exam month</dt><dd>{item.examMonth || "—"}</dd></div>
                  <div><dt>Result declared</dt><dd>{item.resultDeclared || "—"}</dd></div>
                </dl>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyRecords label="No grade records yet." filtered={!!searchQuery || selectedGradeFilter !== "ALL"}
          reset={() => { setSearchQuery(""); setSelectedGradeFilter("ALL"); }} />
      )}
    </div>
  );
}
