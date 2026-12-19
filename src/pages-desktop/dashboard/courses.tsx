import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getTimetableCourses, TimetableCourse } from "@/lib/features";
import { useOfflineData } from "@/hooks/use-offline-data";
import { ErrorDisplay } from "@/components/error-display";
import { EmptyRecords, RecordFilter, RecordSearch, RecordsSkeleton } from "@/components/AcademicRecords";
import { Layers, Bookmark, Monitor, Beaker, Globe, Users, User, MapPin } from "lucide-react";

function CourseCard({ item, index }: { item: TimetableCourse; index: number }) {
  const { lecture, tutorial, practical, project, total } = item.credits;
  return (
    <article className="record-card" role="listitem">
      <div className="record-body">
        <div>
          <div className="record-code">
            #{item.slNo ?? index + 1} <strong>{item.code}</strong>
            {item.courseType && <span>{item.courseType}</span>}
          </div>
          <h2>{item.title}</h2>
          <p>{item.category}</p>
        </div>
        {item.slot && <strong className="course-slot">{item.slot}</strong>}
      </div>
      <div className="course-location">
        <span><User size="1.1em" />{item.faculty?.name || "—"}{item.faculty?.school && ` · ${item.faculty.school}`}</span>
        {item.venue && <span><MapPin size="1.1em" />{item.venue}</span>}
      </div>
      <dl className="record-details">
        <div><dt title="Lecture, tutorial, practical, project">L-T-P-J</dt>
          <dd>{[lecture, tutorial, practical, project].map(value => value ?? 0).join(" – ")}</dd>
        </div>
        <div><dt>Credits</dt><dd>{total}</dd></div>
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
    let total = 0, theoryCount = 0, theoryCredits = 0, labCount = 0, labCredits = 0;
    let onlineCount = 0, onlineCredits = 0, softSkillCount = 0, softSkillCredits = 0, totalCredits = 0;

    courses.forEach((c) => {
      total++;
      const type = c.courseType.toLowerCase();
      const credits = c.credits.total;
      totalCredits += credits;

      if (type.includes("embedded theory")) { theoryCount++; theoryCredits += credits; }
      else if (type.includes("embedded lab")) { labCount++; labCredits += credits; }
      else if (type.includes("theory")) { theoryCount++; theoryCredits += credits; }
      else if (type.includes("lab")) { labCount++; labCredits += credits; }
      else if (type.includes("online")) { onlineCount++; onlineCredits += credits; }
      else if (type.includes("soft skill") || type.includes("skill")) { softSkillCount++; softSkillCredits += credits; }
      else {
        if (c.code.endsWith("P")) { labCount++; labCredits += credits; }
        else { theoryCount++; theoryCredits += credits; }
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

  const filtered = !!searchQuery || selectedTypeFilter !== "ALL" || selectedCategoryFilter !== "ALL";
  const breakdown = [
    { label: "Theory", icon: Monitor, ...courseStats.theory },
    { label: "Lab", icon: Beaker, ...courseStats.lab },
    { label: "Online", icon: Globe, ...courseStats.online },
    { label: "Soft skill", icon: Users, ...courseStats.softSkill },
  ];

  return (
    <div className="desk-page records">
      <div className="record-toolbar">
        <h1>My Courses</h1>
        <div className="record-tools">
          <RecordSearch value={searchQuery} onChange={setSearchQuery} />
          <RecordFilter label="All types" options={filterOptions.types}
            value={selectedTypeFilter} onChange={setSelectedTypeFilter} />
          <RecordFilter label="All categories" options={filterOptions.categories}
            value={selectedCategoryFilter} onChange={setSelectedCategoryFilter} />
        </div>
      </div>

      <dl className="record-summary courses-summary" aria-label="Semester credit summary">
        <div><dt><Layers />Courses</dt><dd>{courseStats.total}</dd></div>
        <div><dt><Bookmark />Credits</dt><dd>{courseStats.totalCredits}</dd></div>
        {breakdown.map(({ label, icon: Icon, count, credits }) => (
          <div key={label}>
            <dt><Icon />{label}</dt>
            <dd>{count} <small>{credits} cr</small></dd>
          </div>
        ))}
      </dl>

      {filtered && filteredCourses.length > 0 && (
        <p className="text-muted-foreground text-sm" role="status">
          {filteredCourses.length} of {courses.length} courses
        </p>
      )}
      {filteredCourses.length ? (
        <div className="record-grid" role="list" aria-label="Registered courses">
          {filteredCourses.map((item, index) => (
            <CourseCard key={item.classId || `${item.code}-${index}`} item={item} index={index} />
          ))}
        </div>
      ) : (
        <EmptyRecords label="No courses registered this semester." filtered={filtered}
          reset={() => { setSearchQuery(""); setSelectedTypeFilter("ALL"); setSelectedCategoryFilter("ALL"); }} />
      )}
    </div>
  );
}
