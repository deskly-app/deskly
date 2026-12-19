import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";
import { getCurriculumCategories, CurriculumCategory } from "@/lib/features";
import { useOfflineData } from "@/hooks/use-offline-data";

import { ErrorDisplay } from "@/components/error-display";
import { ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { DirectoryHeading, DirectoryLoading } from "@/components/StudentDirectory";

export default function CurriculumIndexPage() {
  const { isLoggedIn, loading: authLoading } = useAuth();

  const {
    data: categoriesRaw,
    loading,
    error,
    retry: load,
  } = useOfflineData<CurriculumCategory[]>({
    cacheKey: "deskly::cache::curriculum_categories",
    fetcher: getCurriculumCategories,
    enabled: isLoggedIn && !authLoading,
  });

  const categories = categoriesRaw || [];

  if (authLoading || (loading && categories.length === 0)) {
    return <DirectoryLoading label="Loading curriculum" variant="curriculum" />;
  }

  if (error && categories.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <ErrorDisplay message={error} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <DirectoryHeading title="Course Curriculum">
        <span className="text-sm font-medium text-record-sub">{categories.length} categories</span>
      </DirectoryHeading>
      {!categories.length && <p className="rounded-2xl bg-card text-card-foreground p-6 shadow-xs text-center text-sm">No curriculum categories are available for this semester.</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {categories.map(({ code, name, credits, maxCredits }, index) => (
          <Link key={code} to={`/dashboard/curriculum/${encodeURIComponent(code)}`} state={{ categoryName: name }}
            className="group min-w-0 rounded-3xl focus-visible:ring-2 focus-visible:ring-ring">
            <Card className="h-full gap-6 rounded-3xl p-5 ring-0 transition-shadow group-hover:ring-2 group-hover:ring-ring sm:p-6">
              <CardHeader className="gap-4 px-0">
                <div className="flex items-center justify-between">
                  <Badge className={`rounded-xl border-0 px-3 py-2 text-sm font-bold text-card-foreground ${[
                    "bg-(--tone-1)", "bg-(--tone-2)", "bg-(--tone-3)", "bg-(--tone-4)",
                  ][index % 4]}`}>{code}</Badge>
                  <ArrowUpRight className="size-5 text-(--record-sub) group-hover:text-(--record-ink)" />
                </div>
                <CardTitle className="text-lg font-bold leading-snug wrap-anywhere">{name}</CardTitle>
              </CardHeader>
              <CardContent className="mt-auto space-y-2 px-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="text-(--record-sub)">Credits</span>
                  <strong className="tabular-nums">{credits ?? "—"}{maxCredits > 0 && ` / ${maxCredits}`}</strong>
                </div>
                {maxCredits > 0 && <Progress aria-label={`${name} credits`} value={Math.min(100, 100 * credits / maxCredits)}
                  className="[&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:rounded-full" />}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
