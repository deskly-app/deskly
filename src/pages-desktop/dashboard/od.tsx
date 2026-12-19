import { useState, useMemo } from "react";
import { CalendarDays, Clock, Award } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DirectoryHeading, DirectoryLoading, DirectorySearch } from "@/components/StudentDirectory";
import { useAuth } from "@/hooks/useAuth";
import { getStudentOdDetails, StudentOdDetails } from "@/lib/od";
import { useOfflineData } from "@/hooks/use-offline-data";
import { ErrorDisplay } from "@/components/error-display";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { OfflineDisplay } from "@/components/offline-display";
import { isNetworkError } from "@/lib/utils";

function eventDate(value: string) {
  const [first, last] = value?.trim().split(/\s+(?:to|–|-)\s+/i) ?? [];
  if (!first || first === "-") return "Date TBA";
  return last && last !== first ? `${first} – ${last}` : first;
}

function eventTime(value: string) {
  const text = value?.replace(/\s*hrs/gi, "").trim();
  if (!text || text === "-") return { label: "Time TBA" };
  const parts = text.split(/\s*(?:to|–|-)\s*/i);
  const times = parts.map(part => {
    const match = part.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);
    if (!match) return NaN;
    const hour = Number(match[1]);
    const period = match[3]?.toLowerCase();
    return (period ? hour % 12 + (period === "pm" ? 12 : 0) : hour) * 60 + Number(match[2]);
  });
  if (times.every(t => t === 0)) return { label: "Full day" };
  const elapsed = (times[1] - times[0] + 1440) % 1440;
  const hours = Math.floor(elapsed / 60);
  const minutes = elapsed % 60;
  return {
    label: parts.join(" – "),
    duration: [hours && `${hours}h`, minutes && `${minutes}m`].filter(Boolean).join(" "),
  };
}

export default function DesktopOdPage() {
  const { isLoggedIn, loading: authLoading } = useAuth();
  const isOnline = useOnlineStatus();
  const [searchQuery, setSearchQuery] = useState("");

  const {
    data: odDetails,
    loading,
    error,
    retry: load,
  } = useOfflineData<StudentOdDetails | null>({
    cacheKey: "deskly::cache::od",
    fetcher: async () => {
      const res = await getStudentOdDetails();
      if (!res.success) {
        return { success: false, error: res.error || "Failed to load OD details" };
      }
      return { success: true, data: res.data || null };
    },
    enabled: isLoggedIn && !authLoading,
  });

  const records = useMemo(() => odDetails?.records || [], [odDetails]);
  const totalCount = odDetails?.totalCount ?? records.length;

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter(item => [item.remarks, item.reason, item.date, item.time, item.odType, item.basis]
      .join(" ").toLowerCase().includes(q));
  }, [records, searchQuery]);

  if (!odDetails && !loading && (isOnline === false || isNetworkError(error, isOnline))) {
    return <OfflineDisplay onRetry={load} />;
  }
  if (authLoading || (loading && !odDetails)) return <DirectoryLoading label="Loading on-duty events" variant="od" />;
  if (error && !odDetails) return <ErrorDisplay message={error} onRetry={load} />;

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <DirectoryHeading title="On Duty">
        <DirectorySearch label="Search events, dates or times" value={searchQuery} onChange={setSearchQuery} />
      </DirectoryHeading>
      {error && !isNetworkError(error, isOnline) && (
        <div className="rounded-2xl bg-card text-card-foreground p-4 shadow-xs text-center text-sm" role="alert">
          {error} <Button variant="link" onClick={load}>Retry</Button>
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_3fr]">
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          {[
            { label: "OD hours", value: totalCount, icon: Clock, tone: "bg-(--tone-1)" },
            { label: "Total events", value: records.length, icon: Award, tone: "bg-(--tone-2)" },
          ].map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className={`space-y-3 rounded-2xl p-4 sm:p-6 ${tone}`}>
              <dt className="flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 shrink-0" />{label}</dt>
              <dd className="text-3xl font-bold tracking-tight tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <Card className="min-w-0 gap-0 rounded-3xl py-0 ring-0">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b p-5 sm:px-6">
            <CardTitle className="text-lg font-bold">Events &amp; activities</CardTitle>
            <span role="status" className="text-sm text-(--record-sub)">{filteredRecords.length} of {records.length} events</span>
          </CardHeader>
          <CardContent className="px-5 sm:px-6">
            {!filteredRecords.length ? (
              <p className="py-10 text-center text-sm">
                {searchQuery ? <>No matching activities. <Button variant="link" onClick={() => setSearchQuery("")}>Clear search</Button></>
                  : "No on-duty events recorded this semester."}
              </p>
            ) : (
              <ol className="divide-y">
                {filteredRecords.map((item, i) => {
                  const time = eventTime(item.time);
                  const title = item.remarks?.trim() || item.reason?.trim() || "On-duty event";
                  const description = [item.reason, item.odType, item.basis].filter(text => text && text !== "-" && text !== title).join(" · ");
                  return (
                    <li key={item.slNo ?? i} className="grid min-w-0 gap-3 py-5 text-sm wrap-anywhere md:grid-cols-[1fr_2fr_1fr] md:items-center md:gap-6">
                      <div className="flex items-center gap-2 font-medium">
                        <CalendarDays className="size-4 shrink-0 text-(--record-ink)" />{eventDate(item.date)}
                      </div>
                      <div>
                        <h2 className="text-base font-semibold"><span className="mr-2 text-xs text-(--record-sub)">#{item.slNo ?? i + 1}</span>{title}</h2>
                        {description && <p className="mt-1 text-xs text-(--record-sub)">{description}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums md:flex-col md:items-end md:text-right">
                        <span className="font-medium">{time.label}</span>
                        {time.duration && <Badge className="rounded-lg border-0 bg-(--tone-3) text-card-foreground">{time.duration}</Badge>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
