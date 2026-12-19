import { useState, useMemo } from "react";
import { useParams } from "@/router";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import {
  notifyDownloadCompleted,
  notifyDownloadFailed,
} from "@/lib/notifications";
import {
  getCurriculumCategoryCourses,
  downloadCurriculumSyllabus,
  CurriculumCourse,
} from "@/lib/features";

import { ErrorDisplay } from "@/components/error-display";
import { useOfflineData } from "@/hooks/use-offline-data";
import { fetchWithTimeout } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Download, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DirectoryLoading, DirectorySearch } from "@/components/StudentDirectory";
import { RecordFilter } from "@/components/AcademicRecords";

export default function CategoryCoursesPage() {
  const { isLoggedIn, loading: authLoading } = useAuth();
  const { categoryId } = useParams("/dashboard/curriculum/:categoryId");
  const categoryName = useLocation().state?.categoryName;
  const {
    data: coursesRaw,
    loading,
    error,
    retry: load,
  } = useOfflineData<CurriculumCourse[]>({
    cacheKey: categoryId ? `deskly::cache::curriculum_courses_${categoryId}` : "",
    fetcher: () => getCurriculumCategoryCourses(categoryId!),
    enabled: isLoggedIn && !authLoading && !!categoryId,
  });

  const courses = useMemo(() => coursesRaw || [], [coursesRaw]);
  const [query, setQuery] = useState("");

  // Downloading syllabus state ("picking" | "downloading" | null)
  const [activeCourseState, setActiveCourseState] = useState<Record<string, "picking" | "downloading" | null>>({});
  const [downloadResult, setDownloadResult] = useState<Record<string, { success: boolean; message: string } | null>>({});

  const isAnyBusy = useMemo(
    () => Object.values(activeCourseState).some((state) => state === "picking" || state === "downloading"),
    [activeCourseState]
  );

  const [type, setType] = useState("ALL");
  const types = [...new Set(courses.map(course => course.courseType).filter(Boolean))].sort();
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return courses.filter(
      (c) =>
        (type === "ALL" || type === c.courseType) && (c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.courseType.toLowerCase().includes(q))
    );
  }, [courses, query, type]);

  // Handle downloading syllabus file
  async function handleDownloadSyllabus(courseCode: string) {
    if (isAnyBusy || activeCourseState[courseCode]) return;

    const defaultFilename = `${courseCode}_Syllabus.pdf`;

    // 1. Immediately enter "picking" state so UI disables and shows file dialog state
    setActiveCourseState((prev) => ({ ...prev, [courseCode]: "picking" }));
    setDownloadResult((prev) => ({ ...prev, [courseCode]: null }));

    let savePath: string | null = null;
    try {
      savePath = await save({
        filters: [
          {
            name: "PDF File",
            extensions: ["pdf"],
          },
        ],
        defaultPath: defaultFilename,
      });
    } catch (dialogErr) {
      console.warn("Save dialog failed:", dialogErr);
      setDownloadResult(prev => ({
        ...prev,
        [courseCode]: { success: false, message: "Could not open the save dialog." },
      }));
    }

    // If user cancelled save dialog, exit cleanly and restore idle state immediately
    if (!savePath) {
      setActiveCourseState((prev) => ({ ...prev, [courseCode]: null }));
      return;
    }

    // 2. User selected save path -> enter "downloading" state & fetch from backend
    setActiveCourseState((prev) => ({ ...prev, [courseCode]: "downloading" }));

    try {
      const res = await fetchWithTimeout(downloadCurriculumSyllabus(courseCode), 15000);

      if (!res.success || !res.data) {
        setDownloadResult((prev) => ({
          ...prev,
          [courseCode]: {
            success: false,
            message: res.error ?? "Failed to download syllabus.",
          },
        }));
        return;
      }

      // 3. Write binary buffer to chosen savePath
      const base64Data = res.data.contentBase64;
      if (!base64Data) throw new Error("The syllabus file was empty.");
      const binaryData = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
      await writeFile(savePath, binaryData);

      setDownloadResult((prev) => ({
        ...prev,
        [courseCode]: {
          success: true,
          message: "Saved!",
        },
      }));

      // Native notification feedback
      notifyDownloadCompleted("Syllabus", `${courseCode}.pdf`).catch((err) => {
        console.error("Failed to trigger download notification:", err);
      });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : String(e);
      setDownloadResult((prev) => ({
        ...prev,
        [courseCode]: {
          success: false,
          message: errMsg,
        },
      }));
      notifyDownloadFailed("Syllabus", errMsg).catch((err) => {
        console.error("Failed to trigger download failed notification:", err);
      });
    } finally {
      setActiveCourseState((prev) => ({ ...prev, [courseCode]: null }));
    }
  }

  const isLoading = authLoading || loading;

  if (isLoading && courses.length === 0) {
    return <DirectoryLoading label="Loading courses" variant="courses" />;
  }

  if (error && !courses.length) {
    return (
      <div className="flex h-full items-center justify-center">
        <ErrorDisplay message={error} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <Link to="/dashboard/curriculum" className="flex w-fit items-center gap-2 text-sm font-semibold text-record-ink hover:underline">
        <ArrowLeft className="size-4" /> All categories
      </Link>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">{categoryName || "Course Directory"}</h1>
          <p className="text-xs sm:text-sm text-record-sub mt-1" role="status">{categoryId} · {filtered.length} of {courses.length} courses</p>
        </div>
        <div className="flex w-full min-w-0 flex-wrap gap-3 sm:w-auto">
          <DirectorySearch label="Search code, title or type" value={query} onChange={setQuery} />
          {types.length > 1 && (
            <div className="min-w-0 max-sm:w-full *:h-full *:min-h-10 *:gap-3 *:rounded-xl *:border-(--field-edge) *:bg-card *:text-card-foreground">
              <RecordFilter label="All types" value={type} onChange={setType} options={types} />
            </div>
          )}
        </div>
      </div>
      {!filtered.length ? (
        <div className="rounded-2xl bg-card text-card-foreground p-6 shadow-xs text-center text-sm">
          {courses.length ? <>No matching courses. <Button variant="link" onClick={() => { setQuery(""); setType("ALL"); }}>Clear filters</Button></>
            : "No courses listed in this category."}
        </div>
      ) : (
        <Card className="rounded-3xl py-0 ring-0">
          <Table className="table-fixed text-sm max-md:block">
            <TableHeader className="bg-muted/60 max-md:sr-only">
              <TableRow>
                <TableHead className="w-1/2 px-6">Course</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="w-24 text-center">Credits</TableHead>
                <TableHead className="w-40 pr-6 text-right">Syllabus</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="max-md:block">
              {filtered.map(course => {
                const state = activeCourseState[course.code];
                const result = downloadResult[course.code];
                const Icon = state ? Loader2 : result?.success ? CheckCircle2 : result ? AlertCircle : Download;
                const action = state === "picking" ? "Choosing…" : state === "downloading" ? "Saving…" :
                  result?.success ? "Saved" : result ? "Retry" : "Syllabus";
                return (
                  <TableRow key={course.code} className="max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:gap-x-2 max-md:p-3">
                    <TableCell className="whitespace-normal md:px-6 md:py-4">
                      <span className="text-xs font-bold text-(--record-ink)">{course.code}</span>
                      <h2 className="mt-1 font-semibold wrap-anywhere">{course.title}</h2>
                    </TableCell>
                    <TableCell className="text-xs font-medium whitespace-normal text-(--record-sub) max-md:col-start-1">{course.courseType}</TableCell>
                    <TableCell className="text-center font-semibold max-md:col-start-2 max-md:row-start-1">
                      {course.credits}<span className="md:sr-only"> cr</span>
                    </TableCell>
                    <TableCell className="text-right whitespace-normal md:pr-6">
                      <Button size="sm" variant="outline" disabled={isAnyBusy} aria-busy={!!state}
                        aria-label={`${action} · ${course.code}`} onClick={() => handleDownloadSyllabus(course.code)}
                        className="min-w-24 rounded-xl border-transparent bg-(--tone-2) py-4 font-semibold text-card-foreground hover:bg-(--hover-surface)">
                        <Icon className={state ? "animate-spin" : ""} /> {action}
                      </Button>
                      {result && !result.success && <p role="alert" className="mt-1 text-xs wrap-anywhere text-danger-text">{result.message}</p>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
