import { useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  ChevronRight,
  Info,
  Hash,
  Tag,
  Layers,
  FileText,
  MessageSquare,
  GraduationCap,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getStudentOdDetails, StudentOdDetails, StudentOdRecord } from "@/lib/od";
import { useOfflineData } from "@/hooks/use-offline-data";
import { ErrorDisplay } from "@/components/error-display";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { OfflineDisplay } from "@/components/offline-display";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from "@/components/ui/drawer";
import { isNetworkError } from "@/lib/utils";

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function OdSkeleton() {
  return (
    <div className="w-full space-y-6 pt-1 pb-14 font-saira" role="status" aria-label="Loading on duty">
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-32 rounded-xl" />
        <Skeleton className="h-3.5 w-52 rounded-lg" />
      </div>

      <div className="p-6 sm:p-7 bg-card/60 border border-border/15 rounded-[30px] space-y-4">
        <div className="space-y-1.5">
          <Skeleton className="h-3.5 w-28 rounded" />
          <Skeleton className="h-3 w-40 rounded" />
        </div>
        <Skeleton className="h-14 w-36 rounded-xl" />
        <div className="pt-3 border-t border-border/10">
          <Skeleton className="h-3 w-28 rounded" />
        </div>
      </div>

      <div className="flex justify-between items-center px-1 pt-1">
        <Skeleton className="h-3.5 w-28 rounded" />
        <Skeleton className="h-3 w-12 rounded" />
      </div>

      <div className="flex flex-col gap-3.5">
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            className="p-5 bg-card/60 border border-border/15 rounded-[24px] space-y-3.5"
          >
            <div className="space-y-2">
              <Skeleton className="h-5 w-3/4 rounded" />
              <Skeleton className="h-3 w-1/3 rounded" />
            </div>
            <div className="pt-3 border-t border-border/10 flex justify-between items-center">
              <Skeleton className="h-3.5 w-28 rounded" />
              <Skeleton className="h-3.5 w-28 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Parsers ──────────────────────────────────────────────────────────────────

function parseOdDate(rawDate?: string) {
  if (!rawDate || rawDate.trim() === "-" || rawDate.trim() === "") {
    return { displayDate: "Date TBA" };
  }
  const parts = rawDate.trim().split(/\s+(?:to|-|–|—)\s+/i);
  const startStr = parts[0]?.trim() || "";
  const endStr = parts[1]?.trim();

  const match = startStr.match(/^(\d{1,2})[-/ ]([A-Za-z]+|\d{1,2})[-/ ](\d{2,4})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = match[2].length > 3 ? match[2].slice(0, 3) : match[2];
    const year = match[3];

    let displayDate = `${day} ${month} ${year}`;
    if (endStr && endStr.toLowerCase() !== startStr.toLowerCase()) {
      const endMatch = endStr.match(/^(\d{1,2})[-/ ]([A-Za-z]+|\d{1,2})[-/ ](\d{2,4})$/);
      if (endMatch) {
        const endDay = endMatch[1].padStart(2, "0");
        const endMonth = endMatch[2].length > 3 ? endMatch[2].slice(0, 3) : endMatch[2];
        const endYear = endMatch[3];
        displayDate = `${day} ${month} - ${endDay} ${endMonth} ${endYear}`;
      } else {
        displayDate = `${displayDate} – ${endStr}`;
      }
    }
    return { displayDate };
  }

  return { displayDate: rawDate.trim() };
}

function parseOdTime(rawTime?: string) {
  if (!rawTime || rawTime.trim() === "-" || rawTime.trim() === "") {
    return { timeDisplay: "Time TBA", duration: null, isZeroTime: false };
  }

  const cleaned = rawTime
    .replace(/\s*Hrs\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Check if time is 00:00 (not counted towards OD hours)
  const zeroPattern = /^0?0:00(:00)?(\s*(to|-)\s*0?0:00(:00)?)?$/i;
  if (zeroPattern.test(cleaned)) {
    return {
      timeDisplay: "00:00 Hrs",
      duration: null,
      isZeroTime: true,
    };
  }

  const parts = cleaned.split(/\s*(?:to|-)\s*/i);
  if (parts.length === 2) {
    const start = parts[0].trim();
    const end = parts[1].trim();

    const startMatch = start.match(/^(\d{1,2}):(\d{2})/);
    const endMatch = end.match(/^(\d{1,2}):(\d{2})/);

    if (startMatch && endMatch) {
      const startH = parseInt(startMatch[1], 10);
      const startM = parseInt(startMatch[2], 10);
      const endH = parseInt(endMatch[1], 10);
      const endM = parseInt(endMatch[2], 10);

      let diffMins = endH * 60 + endM - (startH * 60 + startM);
      if (diffMins < 0) diffMins += 24 * 60;

      if (diffMins === 0 && startH === 0 && startM === 0) {
        return {
          timeDisplay: "00:00 Hrs",
          duration: null,
          isZeroTime: true,
        };
      }

      const durHours = Math.floor(diffMins / 60);
      const durMins = diffMins % 60;

      let duration = "";
      if (durHours > 0 && durMins > 0) {
        duration = `${durHours}h ${durMins}m`;
      } else if (durHours > 0) {
        duration = `${durHours}h`;
      } else if (durMins > 0) {
        duration = `${durMins}m`;
      }

      return {
        timeDisplay: `${start} - ${end}`,
        duration: duration || null,
        isZeroTime: false,
      };
    }

    return {
      timeDisplay: `${start} - ${end}`,
      duration: null,
      isZeroTime: false,
    };
  }

  return {
    timeDisplay: cleaned,
    duration: null,
    isZeroTime: false,
  };
}

function cleanValue(value?: string) {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "-") return "—";
  return trimmed;
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────

function OdDetailDrawer({
  item,
  semesterId,
  onClose,
}: {
  item: StudentOdRecord;
  semesterId?: string;
  onClose: () => void;
}) {
  const title = cleanValue(item.reason) !== "—" ? item.reason.trim() : "On Duty Record";
  const remarks = cleanValue(item.remarks);
  const dateInfo = parseOdDate(item.date);
  const timeInfo = parseOdTime(item.time);

  const detailRows = [
    { icon: Hash, label: "Serial No", value: `#${item.slNo}` },
    { icon: Tag, label: "OD Type", value: cleanValue(item.odType) },
    { icon: Layers, label: "Basis", value: cleanValue(item.basis) },
    { icon: Calendar, label: "Date", value: dateInfo.displayDate },
    {
      icon: Clock,
      label: "Time",
      value: timeInfo.isZeroTime
        ? "00:00 Hrs (Not counted)"
        : timeInfo.duration
          ? `${timeInfo.timeDisplay} (${timeInfo.duration})`
          : cleanValue(item.time),
    },
    { icon: FileText, label: "Reason", value: cleanValue(item.reason) },
    ...(semesterId ? [{ icon: GraduationCap, label: "Semester", value: semesterId }] : []),
  ];

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader className="!text-left items-start pb-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/60">
            {cleanValue(item.odType) !== "—" ? item.odType : "On Duty Record"}
          </p>
          <DrawerTitle className="text-lg font-bold text-foreground leading-snug break-words">
            {title}
          </DrawerTitle>
          <DrawerDescription className="text-xs text-muted-foreground">
            {dateInfo.displayDate}
            {!timeInfo.isZeroTime && timeInfo.duration ? ` · ${timeInfo.duration}` : ""}
          </DrawerDescription>
        </DrawerHeader>

        <div className="px-4 pb-6 space-y-5 overflow-y-auto">
          {timeInfo.isZeroTime && (
            <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-muted/40 border border-border/15 text-xs text-muted-foreground leading-relaxed">
              <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span>
                Time is recorded as <strong className="text-foreground">00:00 Hrs</strong> — this
                entry is not counted towards your total OD hours.
              </span>
            </div>
          )}

          {remarks !== "—" && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest leading-none">
                <MessageSquare className="w-3 h-3 shrink-0" />
                <span>Remarks</span>
              </div>
              <p className="text-sm text-foreground/90 leading-relaxed break-words text-left">
                {remarks}
              </p>
            </div>
          )}

          <div className="space-y-2.5">
            <p className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest leading-none">
              Record Details
            </p>
            <div className="divide-y divide-border/10 border-y border-border/10">
              {detailRows.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-start justify-between gap-4 py-3">
                  <div className="flex items-center gap-2 pt-0.5 shrink-0">
                    <Icon className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
                    <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-wider leading-none">
                      {label}
                    </span>
                  </div>
                  <span className="text-sm font-semibold text-foreground text-right break-words min-w-0 max-w-[65%]">
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function MobileOdPage() {
  const { isLoggedIn, loading: authLoading } = useAuth();
  const isOnline = useOnlineStatus();
  const [selected, setSelected] = useState<StudentOdRecord | null>(null);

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

  const showOffline =
    !odDetails && !loading && (isOnline === false || isNetworkError(error, isOnline));

  if (showOffline) {
    return <OfflineDisplay onRetry={load} />;
  }

  if (authLoading || (loading && !odDetails)) {
    return <OdSkeleton />;
  }

  if (error && !odDetails) {
    return (
      <div className="flex h-full items-center justify-center font-saira px-4">
        <ErrorDisplay message={error} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 pt-1 pb-14 font-saira select-none overscroll-y-contain relative">
      {/* Error banner */}
      {error && !isNetworkError(error, isOnline) && (
        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-2xl">
          <p className="text-xs font-medium truncate">Sync failed — {error}</p>
          <button
            type="button"
            onClick={load}
            className="text-xs font-semibold uppercase tracking-wider shrink-0 border-0 bg-transparent text-destructive cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Header */}
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground leading-none">
          On Duty
        </h1>
        <p className="text-xs text-muted-foreground/60">
          Approved attendance compensation records
        </p>
      </header>

      {/* Hero Stats Card */}
      <div className="bg-gradient-to-br from-card/90 to-card/45 border border-border/15 p-6 sm:p-7 rounded-[30px] shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold tracking-wider text-muted-foreground/50 uppercase leading-none">
            Total OD Hours
          </span>
          <span className="text-xs font-semibold text-muted-foreground/50 tabular-nums">
            {records.length} {records.length === 1 ? "event" : "events"}
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-5xl sm:text-6xl font-black text-foreground tracking-tight tabular-nums leading-none">
            {totalCount}
          </span>
          <span className="text-sm sm:text-base font-semibold text-muted-foreground/50 leading-none">
            {totalCount === 1 ? "hour approved" : "hours approved"}
          </span>
        </div>
      </div>

      {/* Section Header */}
      <div className="flex items-center justify-between pt-1 px-1">
        <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground/50">
          Events & Activities
        </h2>
        <span className="text-xs font-medium text-muted-foreground/45">
          Tap for details
        </span>
      </div>

      {/* Events List */}
      <div className="flex flex-col gap-3.5">
        {records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center border border-dashed border-border/20 rounded-[28px] bg-muted/5">
            <h3 className="text-sm font-semibold text-foreground">No Records Found</h3>
            <p className="text-xs text-muted-foreground/50 mt-1 max-w-xs">
              No On Duty entries recorded for this semester.
            </p>
          </div>
        ) : (
          records.map((item, idx) => {
            const title = cleanValue(item.reason) !== "—" ? item.reason.trim() : "On Duty Event";
            const remarks = cleanValue(item.remarks);
            const showRemarksPreview = remarks !== "—" && remarks !== title;
            const dateInfo = parseOdDate(item.date);
            const timeInfo = parseOdTime(item.time);
            const metaParts = [item.odType, item.basis].filter(
              (v) => v && v.trim() !== "" && v.trim() !== "-"
            );

            return (
              <button
                key={`${item.slNo}-${idx}`}
                type="button"
                onClick={() => setSelected(item)}
                className="w-full text-left p-5 bg-gradient-to-br from-card/90 to-card/45 border border-border/15 rounded-[24px] shadow-sm space-y-3.5 active:opacity-80 transition-opacity cursor-pointer"
              >
                {/* Title & Chevron */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    {metaParts.length > 0 && (
                      <p className="text-[11px] font-semibold text-muted-foreground/55 truncate">
                        {metaParts.join(" · ")}
                      </p>
                    )}
                    <h3 className="text-[15px] font-bold text-foreground leading-snug break-words tracking-tight">
                      {title}
                    </h3>
                    {showRemarksPreview && (
                      <p className="text-xs text-muted-foreground/70 leading-relaxed line-clamp-2 break-words pt-0.5">
                        {remarks}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground/40 shrink-0 mt-1" />
                </div>

                {/* Date & Time / Not Counted Notice */}
                <div className="pt-3 border-t border-border/10 flex flex-wrap items-center justify-between gap-y-2 gap-x-4 text-xs">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
                    <span className="font-medium">{dateInfo.displayDate}</span>
                  </div>

                  {timeInfo.isZeroTime ? (
                    <div className="flex items-center gap-1.5 text-muted-foreground/75">
                      <Info className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="font-medium">Not counted towards OD hours</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
                      <span className="font-semibold text-foreground">
                        {timeInfo.duration || timeInfo.timeDisplay}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Extra Info Drawer */}
      {selected && (
        <OdDetailDrawer
          item={selected}
          semesterId={odDetails?.semesterId}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
