import { Skeleton } from "@/components/ui/skeleton";
import { Search, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function RecordSearch({
  value,
  onChange,
  placeholder = "Search code or title...",
}: {
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative flex items-center w-full sm:w-64 lg:w-80 min-w-0 text-muted-foreground">
      <Search className="absolute left-3.5 w-4 h-4 pointer-events-none" aria-hidden="true" />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full h-11 pl-10 pr-9 rounded-2xl bg-card text-card-foreground border border-field-edge/60 text-sm placeholder:text-record-sub outline-none focus:border-ring focus:ring-2 focus:ring-ring/20 transition-colors"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-2 p-1.5 rounded-lg text-muted-foreground hover:text-primary transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function RecordFilter({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={label}
        className="h-11 min-w-0 w-auto max-w-64 px-4 rounded-2xl bg-card text-card-foreground border border-field-edge/60 text-sm shadow-xs"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-xl">
        <SelectItem value="ALL">{label}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const METRIC_TONES = [
  "bg-tone-1",
  "bg-tone-2",
  "bg-tone-3",
  "bg-tone-4",
  "bg-tone-2",
  "bg-tone-1",
] as const;

export function RecordsSkeleton({ page, metrics }: { page: string; metrics: number }) {
  const metricCols =
    metrics === 6
      ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
      : metrics === 3
        ? "grid-cols-2 md:grid-cols-3"
        : "grid-cols-2 lg:grid-cols-4";

  return (
    <div
      className="flex flex-col gap-4 min-w-0"
      role="status"
      aria-label={`Loading ${page}`}
      aria-busy="true"
    >
      {/* Toolbar: Title + Filter/Search controls */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-8 w-44 rounded-xl" />
          {page === "contacts" && <Skeleton className="h-4 w-60 rounded-lg" />}
        </div>
        {page === "attendance" ? (
          <div className="inline-flex items-center gap-1.5 p-1.5 rounded-full liquid-glass">
            {[44, 60, 48, 84].map((w, i) => (
              <Skeleton key={i} className="h-8 rounded-full" style={{ width: w }} />
            ))}
          </div>
        ) : page === "courses" ? (
          <div className="flex items-center flex-wrap gap-2.5">
            <Skeleton className="h-11 w-64 rounded-2xl" />
            <Skeleton className="h-11 w-32 rounded-2xl" />
            <Skeleton className="h-11 w-36 rounded-2xl" />
          </div>
        ) : (
          <Skeleton className="h-11 w-full sm:w-72 rounded-2xl" />
        )}
      </div>

      {/* Summary Metric Tiles */}
      {metrics > 0 && (
        <div className={`grid gap-3 sm:gap-4 ${metricCols}`}>
          {Array.from({ length: metrics }, (_, i) => (
            <div
              key={i}
              className={`flex items-center justify-between gap-3 p-4 sm:p-5 rounded-2xl ${METRIC_TONES[i % METRIC_TONES.length]}`}
            >
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4 rounded-md" />
                <Skeleton className="h-3.5 w-16 rounded-md" />
              </div>
              <Skeleton className="h-7 w-12 rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {/* Grades Filter Bar */}
      {page === "grades" && (
        <div className="grid grid-cols-5 lg:grid-cols-10 gap-1.5 rounded-2xl p-2 liquid-glass">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-9 rounded-xl" />
          ))}
        </div>
      )}

      {/* Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 6 }, (_, i) => (
          <div className="rounded-2xl liquid-glass p-5 flex flex-col gap-4" key={i}>
            {page === "contacts" ? (
              <>
                <div className="flex items-center gap-3">
                  <Skeleton className="h-9 w-9 rounded-xl shrink-0" />
                  <Skeleton className="h-5 w-3/4 rounded-lg" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-full rounded" />
                  <Skeleton className="h-3.5 w-4/5 rounded" />
                </div>
                <div className="flex items-center justify-between gap-3 pt-3.5 border-t border-divider mt-auto">
                  <Skeleton className="h-4 w-40 rounded" />
                  <Skeleton className="h-8 w-20 rounded-xl" />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-3.5 w-20 rounded" />
                      <Skeleton className="h-5 w-14 rounded-lg" />
                    </div>
                    <Skeleton className="h-5 w-5/6 rounded-lg" />
                    <Skeleton className="h-3.5 w-1/2 rounded" />
                  </div>
                  {page === "attendance" ? (
                    <Skeleton className="w-14 h-14 rounded-full shrink-0" />
                  ) : page === "grades" ? (
                    <Skeleton className="w-12 h-12 rounded-xl shrink-0" />
                  ) : (
                    <Skeleton className="h-8 w-20 rounded-xl shrink-0" />
                  )}
                </div>
                <div className="flex items-center justify-between gap-3 pt-3.5 border-t border-divider mt-auto">
                  <Skeleton className="h-3.5 w-24 rounded" />
                  <Skeleton className="h-3.5 w-32 rounded" />
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyRecords({
  label,
  filtered,
  reset,
}: {
  label: string;
  filtered: boolean;
  reset: () => void;
}) {
  return (
    <div
      className="rounded-2xl liquid-glass text-card-foreground p-6 sm:p-8 text-center space-y-2"
      role="status"
    >
      <p className="text-sm text-muted-foreground">
        {filtered ? "No courses match these filters." : label}
      </p>
      {filtered && (
        <button
          type="button"
          className="text-sm text-primary font-semibold hover:underline cursor-pointer"
          onClick={reset}
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

export function AcademicListSkeleton({ page }: { page: string }) {
  const isMarks = page === "marks";
  const isTimetable = page === "timetable";
  const isExams = page === "exams";
  const isPayments = page === "payments";

  return (
    <div
      className="flex flex-col gap-4 min-w-0"
      role="status"
      aria-busy="true"
      aria-label={`Loading ${page}`}
    >
      {/* Page Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="space-y-1.5">
          <Skeleton className="h-8 w-44 rounded-xl" />
          {(isMarks || isTimetable || isExams) && <Skeleton className="h-4 w-56 rounded-lg" />}
        </div>
        {isExams ? (
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex gap-1.5 p-1.5 rounded-full liquid-glass">
              <Skeleton className="h-8 w-16 rounded-full" />
              <Skeleton className="h-8 w-16 rounded-full" />
              <Skeleton className="h-8 w-14 rounded-full" />
            </div>
            <Skeleton className="h-10 w-32 rounded-2xl" />
          </div>
        ) : isTimetable ? (
          <Skeleton className="h-10 w-36 rounded-2xl" />
        ) : (
          <Skeleton className="h-11 w-full sm:w-80 rounded-2xl" />
        )}
      </div>

      {/* Split Layout matching each page */}
      <div
        className={`grid items-start gap-4 ${
          isMarks
            ? "lg:grid-cols-[minmax(11rem,16%)_minmax(0,1fr)]"
            : isTimetable
              ? "lg:grid-cols-[minmax(13rem,19%)_minmax(0,1fr)]"
              : "lg:grid-cols-[minmax(16rem,28%)_minmax(0,1fr)]"
        }`}
      >
        {/* Left Sidebar Skeleton */}
        <aside className="rounded-3xl liquid-glass overflow-hidden">
          {isMarks ? (
            <div className="p-3 space-y-2">
              <Skeleton className="h-4 w-20 mx-2 my-1 rounded" />
              {Array.from({ length: 7 }, (_, i) => (
                <Skeleton key={i} className="h-11 w-full rounded-xl" />
              ))}
            </div>
          ) : isTimetable ? (
            <div className="p-3 space-y-2.5">
              <div className="flex items-center justify-between px-2 py-1">
                <Skeleton className="h-5 w-28 rounded" />
                <Skeleton className="h-4 w-12 rounded" />
              </div>
              <div className="grid grid-cols-7 lg:grid-cols-1 gap-1.5">
                {Array.from({ length: 7 }, (_, i) => (
                  <Skeleton key={i} className="h-14 lg:h-12 w-full rounded-xl" />
                ))}
              </div>
              <Skeleton className="h-8 w-full rounded-lg mt-2" />
            </div>
          ) : isExams ? (
            <>
              <div className="bg-tone-2 p-5 space-y-4">
                <Skeleton className="h-4 w-24 rounded" />
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="flex flex-col items-center gap-1.5">
                      <Skeleton className="h-7 w-10 rounded-lg" />
                      <Skeleton className="h-3 w-8 rounded" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-5 space-y-3">
                <Skeleton className="h-3.5 w-28 rounded" />
                <Skeleton className="h-6 w-4/5 rounded-lg" />
                <Skeleton className="h-4 w-3/5 rounded" />
                <Skeleton className="h-4 w-1/2 rounded" />
                <Skeleton className="h-4 w-2/3 rounded" />
              </div>
            </>
          ) : isPayments ? (
            <>
              <div className="bg-tone-2 p-5 space-y-2.5">
                <Skeleton className="h-4 w-36 rounded" />
                <Skeleton className="h-8 w-40 rounded-lg" />
                <Skeleton className="h-3.5 w-48 rounded" />
              </div>
              <div className="p-5 grid grid-cols-2 lg:grid-cols-1 gap-4">
                {Array.from({ length: 3 }, (_, i) => (
                  <div key={i} className="space-y-1.5">
                    <Skeleton className="h-3 w-24 rounded" />
                    <Skeleton className="h-4 w-36 rounded" />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="p-5 space-y-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full rounded-xl" />
              ))}
            </div>
          )}
        </aside>

        {/* Right Main Panel Skeleton */}
        <section className="rounded-3xl liquid-glass overflow-hidden min-w-0">
          {isMarks ? (
            <>
              <div className="bg-tone-2 p-5 sm:p-7 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-2 flex-1 min-w-48">
                  <Skeleton className="h-3.5 w-36 rounded" />
                  <Skeleton className="h-7 w-2/3 rounded-lg" />
                  <Skeleton className="h-4 w-1/2 rounded" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-24 rounded" />
                  <Skeleton className="h-8 w-28 rounded-lg" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
              </div>
              <div className="flex gap-4 border-b border-divider px-6 py-3.5">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-5 w-20 rounded" />
                ))}
              </div>
              <div className="divide-y divide-divider px-6">
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="flex items-center justify-between gap-4 py-4">
                    <Skeleton className="h-4 w-1/3 rounded" />
                    <Skeleton className="h-4 w-20 rounded" />
                    <Skeleton className="h-4 w-20 rounded" />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-divider px-5 py-4">
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-44 rounded-lg" />
                  <Skeleton className="h-3.5 w-56 rounded" />
                </div>
                <Skeleton className="h-8 w-24 rounded-xl" />
              </div>
              <div className="divide-y divide-divider px-5">
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="flex items-center justify-between gap-4 py-5">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-3.5 w-32 rounded" />
                        <Skeleton className="h-5 w-3/4 rounded-lg" />
                        <Skeleton className="h-3.5 w-1/2 rounded" />
                      </div>
                    </div>
                    <Skeleton className="h-8 w-20 rounded-xl shrink-0" />
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
