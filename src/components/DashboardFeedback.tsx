import { DesktopSkeleton } from "@/components/DesktopSkeleton";
import { CircleCheck, Clock3 } from "lucide-react";
import type { FeedbackStatus } from "@/lib/features";

function statusOf(value: string) {
  const text = value.trim();
  if (/\b(not (yet )?(given|submitted)|pending)\b/i.test(text)) return "Pending";
  if (/\b(given|submitted)\b/i.test(text)) return "Submitted";
  return text || "Unavailable";
}

type Props = { records: FeedbackStatus[] | null; loading: boolean; className?: string };

export function DashboardFeedback({ records, loading, className = "" }: Props) {
  const groups =
    records?.map((record) => ({
      type: record.type,
      periods: [
        { label: "Mid semester", status: statusOf(record.midSemester) },
        { label: "End semester", status: statusOf(record.teeSemester) },
      ],
    })) ?? [];
  const periods = groups.flatMap((group) => group.periods);
  const submitted = periods.filter((period) => period.status === "Submitted").length;
  const total = submitted + periods.filter((period) => period.status === "Pending").length;

  return (
    <section
      className={`rounded-2xl liquid-glass text-card-foreground p-4 sm:p-5 lg:p-6 min-w-0 flex flex-col gap-3 overflow-auto custom-scrollbar ${className}`}
      aria-label="Feedback status"
    >
      <h2 className="font-semibold text-base sm:text-lg tracking-tight text-card-foreground">
        Feedback status
      </h2>
      {!groups.length &&
        (loading ? (
          <DesktopSkeleton className="flex-1" label="Loading feedback" rows={5} />
        ) : (
          <p className="text-xs text-muted-foreground mt-1">No feedback available.</p>
        ))}
      {total > 0 && (
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <progress
            value={submitted}
            max={total}
            aria-label="Feedback submitted"
            className="desk-progress flex-1 min-w-0 h-1.5 rounded-full bg-muted text-primary"
          />
          <span className="tabular-nums shrink-0">
            {submitted} of {total}
          </span>
        </div>
      )}
      <div className="flex-1 flex flex-col justify-evenly divide-y divide-divider">
        {groups.map(({ type, periods }, index) => (
          <div className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1.5" key={index}>
            <h3 className="font-semibold text-xs sm:text-sm text-foreground break-words">{type}</h3>
            <dl className="grid gap-1.5 text-xs">
              {periods.map(({ label, status }) => (
                <div
                  key={label}
                  className="flex items-center justify-between flex-wrap gap-1.5 text-muted-foreground"
                >
                  <dt>{label}</dt>
                  <dd
                    data-status={status}
                    className={`flex items-center gap-1 font-semibold break-words ${
                      status === "Submitted"
                        ? "text-success"
                        : status === "Pending"
                          ? "text-warning"
                          : "text-foreground"
                    }`}
                  >
                    {status === "Submitted" && <CircleCheck className="w-3.5 h-3.5 shrink-0" />}
                    {status === "Pending" && <Clock3 className="w-3.5 h-3.5 shrink-0" />}
                    {status}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}
