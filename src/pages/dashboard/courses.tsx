import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getTimetableCourses, TimetableCourse } from "@/lib/features";
import { useOfflineData } from "@/hooks/use-offline-data";
import { ErrorDisplay } from "@/components/error-display";
import {
  EmptyRecords,
  RecordFilter,
  RecordSearch,
  RecordsSkeleton,
} from "@/components/AcademicRecords";
import { Layers, Bookmark, Monitor, Beaker, Globe, Users, User, MapPin } from "lucide-react";

const SUMMARY_TONES = [
  "bg-tone-1",
  "bg-tone-2",
  "bg-tone-3",
  "bg-tone-4",
  "bg-tone-2",
  "bg-tone-1",
] as const;

function CourseCard({ item, index }: { item: TimetableCourse; index: number }) {
  const { lecture, tutorial, practical, project, total } = item.credits;
  return (
    <article
      className="flex flex-col gap-3 min-w-0 break-words rounded-2xl liquid-glass text-card-foreground p-4 sm:p-5 text-sm tabular-nums"
      role="listitem"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="flex items-center flex-wrap gap-2 text-xs font-medium text-record-sub">
            <span>#{item.slNo ?? index + 1}</span>
            <strong className="text-record-ink font-bold tracking-wide">{item.code}</strong>
            {item.courseType && (
              <span className="px-2 py-0.5 rounded-lg bg-muted text-muted-foreground">
                {item.courseType}
              </span>
            )}
          </div>
          <h2 className="text-balance font-bold text-base leading-snug tracking-tight my-1.5 text-card-foreground">
            {item.title}
          </h2>
          <p className="text-xs text-record-sub font-medium">{item.category}</p>
        </div>
        {item.slot && (
          <strong className="text-primary bg-tone-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold max-w-36 break-words">
            {item.slot}
          </strong>
        )}
      </div>

      <div className="flex items-center flex-wrap justify-between gap-2 mt-auto text-xs font-medium text-card-foreground">
        <span className="flex items-center gap-1.5 min-w-0">
          <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <span className="truncate">
            {item.faculty?.name || "—"}
            {item.faculty?.school && ` · ${item.faculty.school}`}
          </span>
        </span>
        {item.venue && (
          <span className="flex items-center gap-1.5 shrink-0">
            <MapPin className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            {item.venue}
          </span>
        )}
      </div>

      <dl className="flex items-baseline justify-between flex-wrap gap-3 border-t border-divider pt-3 text-xs">
        <div>
          <dt className="text-muted-foreground" title="Lecture, tutorial, practical, project">
            L-T-P-J
          </dt>
          <dd className="font-semibold mt-0.5">
            {[lecture, tutorial, practical, project].map((value) => value ?? 0).join(" – ")}
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-muted-foreground">Credits</dt>
          <dd className="font-semibold mt-0.5">{total}</dd>
        </div>
      </dl>
    </article>
  );
}

export default function CoursesPage() {
  const { isLoggedIn, loading: authLoading } = useAuth();
  const {
    data: coursesRaw,
    loading,
    error,
    retry: load,
  } = useOfflineData<TimetableCourse[]>({
    cacheKey: "deskly::cache::courses",
    fetcher: getTimetableCourses,
    enabled: isLoggedIn && !authLoading,
  });

  const courses = useMemo(() => coursesRaw || [], [coursesRaw]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState("ALL");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("ALL");

  const filterOptions = useMemo(() => {
    const types = new Set<string>();
    const categories = new Set<string>();
    courses.forEach((c) => {
      if (c.courseType.trim()) types.add(c.courseType.trim());
      if (c.category.trim()) categories.add(c.category.trim());
    });
    return {
      types: Array.from(types).sort(),
      categories: Array.from(categories).sort(),
    };
  }, [courses]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const matchesSearch =
        c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.title.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesType =
        selectedTypeFilter === "ALL" || c.courseType.trim() === selectedTypeFilter;
      const matchesCategory =
        selectedCategoryFilter === "ALL" || c.category.trim() === selectedCategoryFilter;
      return matchesSearch && matchesType && matchesCategory;
    });
  }, [courses, searchQuery, selectedTypeFilter, selectedCategoryFilter]);

  const courseStats = useMemo(() => {
    let total = 0,
      theoryCount = 0,
      theoryCredits = 0,
      labCount = 0,
      labCredits = 0;
    let onlineCount = 0,
      onlineCredits = 0,
      softSkillCount = 0,
      softSkillCredits = 0,
      totalCredits = 0;

    courses.forEach((c) => {
      total++;
      const type = c.courseType.toLowerCase();
      const credits = c.credits.total;
      totalCredits += credits;

      if (type.includes("embedded theory")) {
        theoryCount++;
        theoryCredits += credits;
      } else if (type.includes("embedded lab")) {
        labCount++;
        labCredits += credits;
      } else if (type.includes("theory")) {
        theoryCount++;
        theoryCredits += credits;
      } else if (type.includes("lab")) {
        labCount++;
        labCredits += credits;
      } else if (type.includes("online")) {
        onlineCount++;
        onlineCredits += credits;
      } else if (type.includes("soft skill") || type.includes("skill")) {
        softSkillCount++;
        softSkillCredits += credits;
      } else {
        if (c.code.endsWith("P")) {
          labCount++;
          labCredits += credits;
        } else {
          theoryCount++;
          theoryCredits += credits;
        }
      }
    });

    return {
      total,
      theory: { count: theoryCount, credits: theoryCredits },
      lab: { count: labCount, credits: labCredits },
      online: { count: onlineCount, credits: onlineCredits },
      softSkill: { count: softSkillCount, credits: softSkillCredits },
      totalCredits,
    };
  }, [courses]);

  if (authLoading || (loading && courses.length === 0)) {
    return <RecordsSkeleton page="courses" metrics={6} />;
  }

  if (error && courses.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <ErrorDisplay message={error} onRetry={load} />
      </div>
    );
  }

  const filtered =
    !!searchQuery || selectedTypeFilter !== "ALL" || selectedCategoryFilter !== "ALL";

  const summaryItems = [
    { label: "Courses", icon: Layers, value: courseStats.total, sub: null as string | null },
    { label: "Credits", icon: Bookmark, value: courseStats.totalCredits, sub: null as string | null },
    { label: "Theory", icon: Monitor, value: courseStats.theory.count, sub: `${courseStats.theory.credits} cr` },
    { label: "Lab", icon: Beaker, value: courseStats.lab.count, sub: `${courseStats.lab.credits} cr` },
    { label: "Online", icon: Globe, value: courseStats.online.count, sub: `${courseStats.online.credits} cr` },
    { label: "Soft skill", icon: Users, value: courseStats.softSkill.count, sub: `${courseStats.softSkill.credits} cr` },
  ];

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">
          My Courses
        </h1>
        <div className="flex items-center flex-wrap gap-2.5 min-w-0 w-full sm:w-auto">
          <RecordSearch value={searchQuery} onChange={setSearchQuery} />
          <RecordFilter
            label="All types"
            options={filterOptions.types}
            value={selectedTypeFilter}
            onChange={setSelectedTypeFilter}
          />
          <RecordFilter
            label="All categories"
            options={filterOptions.categories}
            value={selectedCategoryFilter}
            onChange={setSelectedCategoryFilter}
          />
        </div>
      </div>

      <dl
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4"
        aria-label="Semester credit summary"
      >
        {summaryItems.map(({ label, icon: Icon, value, sub }, idx) => (
          <div
            key={label}
            className={`flex flex-col xl:flex-row xl:items-center justify-between gap-2 p-4 rounded-2xl ${SUMMARY_TONES[idx]}`}
          >
            <dt className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </dt>
            <dd className="text-2xl font-bold leading-none tracking-tight tabular-nums">
              {value}{" "}
              {sub && (
                <small className="text-xs text-record-sub font-medium whitespace-nowrap">
                  {sub}
                </small>
              )}
            </dd>
          </div>
        ))}
      </dl>

      {filtered && filteredCourses.length > 0 && (
        <p className="text-muted-foreground text-xs sm:text-sm" role="status">
          {filteredCourses.length} of {courses.length} courses
        </p>
      )}
      {filteredCourses.length ? (
        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          role="list"
          aria-label="Registered courses"
        >
          {filteredCourses.map((item, index) => (
            <CourseCard
              key={item.classId || `${item.code}-${index}`}
              item={item}
              index={index}
            />
          ))}
        </div>
      ) : (
        <EmptyRecords
          label="No courses registered this semester."
          filtered={filtered}
          reset={() => {
            setSearchQuery("");
            setSelectedTypeFilter("ALL");
            setSelectedCategoryFilter("ALL");
          }}
        />
      )}
    </div>
  );
}
