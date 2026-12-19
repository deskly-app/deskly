import { useAuth } from "@/hooks/useAuth";
import { getHodDeanDetails, HodDeanDetail } from "@/lib/features";
import { useOfflineData } from "@/hooks/use-offline-data";

import { ErrorDisplay } from "@/components/error-display";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DirectoryHeading, DirectoryLoading, Field, Portrait } from "@/components/StudentDirectory";
import { Button } from "@/components/ui/button";

export default function HodDeanDetailsPage() {
  const { loading: authLoading } = useAuth();
  const {
    data: details,
    loading,
    error,
    retry: fetchDetails,
  } = useOfflineData<HodDeanDetail[]>({
    cacheKey: "deskly::cache::hod_dean_details",
    fetcher: getHodDeanDetails,
  });

  if (authLoading || (loading && !details)) return <DirectoryLoading label="Loading HOD and dean details" variant="faculty" />;
  if (!details) return <ErrorDisplay message={error ?? "No contacts available."} onRetry={fetchDetails} />;

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <DirectoryHeading title="HOD & Dean" />
      {!details.length && (
        <div className="rounded-2xl bg-card text-card-foreground p-6 shadow-xs text-center text-sm">
          No HOD or dean details available. <Button variant="link" onClick={fetchDetails}>Retry</Button>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {details.map((item, i) => (
          <Card key={`${item.role}-${i}`} className="min-w-0 gap-0 rounded-3xl py-0 ring-0">
            <CardHeader className="flex flex-wrap items-center gap-5 bg-(--tone-2) p-5 group-even/card:bg-(--tone-1) sm:p-7">
              <Portrait photo={item.photo} name={item.name} className="size-24 bg-card ring-4 ring-card sm:size-28" />
              <div className="min-w-0 flex-1 basis-40 space-y-2 wrap-anywhere">
                <Badge variant="outline" className="max-w-full rounded-full border-0 bg-card px-3 whitespace-normal text-(--record-ink)">{item.role || "Faculty"}</Badge>
                <CardTitle className="text-xl font-bold leading-snug sm:text-2xl">{item.name}</CardTitle>
                <p className="text-sm text-(--record-sub)">{item.school}</p>
              </div>
            </CardHeader>
            <CardContent className="mt-auto p-5 sm:p-7">
              <dl className="grid grid-cols-2 gap-5">
                <Field label="Cabin room" value={item.cabin} />
                <Field label="Intercom" value={item.intercom} copy />
                <Field label="Email address" value={item.email} className="col-span-2 border-t pt-4" copy />
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
