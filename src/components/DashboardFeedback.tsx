import { DesktopSkeleton } from "@/components/DesktopSkeleton";
import { CircleCheck, Clock3 } from "lucide-react";
import type { FeedbackStatus } from "@/lib/features";

function statusOf(value: string) {
  const text = value.trim();
  if (/\b(not (yet )?(given|submitted)|pending)\b/i.test(text)) return "Pending";
  if (/\b(given|submitted)\b/i.test(text)) return "Submitted";
  return text || "Unavailable";
}

type Props = { records: FeedbackStatus[] | null; loading: boolean };

export function DashboardFeedback({ records, loading }: Props) {
  const groups = records?.map(record => ({
    type: record.type,
    periods: [
      { label: "Mid semester", status: statusOf(record.midSemester) },
      { label: "End semester", status: statusOf(record.teeSemester) },
    ],
  })) ?? [];
  const periods = groups.flatMap(group => group.periods);
  const submitted = periods.filter(period => period.status === "Submitted").length;
  const total = submitted + periods.filter(period => period.status === "Pending").length;

  return (
    <section className="desk-panel desk-feedback" aria-label="Feedback status">
      <h2>Feedback status</h2>
      {!groups.length && (loading ? <DesktopSkeleton label="Loading feedback" rows={5}/> : <p>No feedback available.</p>)}
      {total > 0 && (
        <div className="desk-completion">
          <progress value={submitted} max={total} aria-label="Feedback submitted" />
          <span>{submitted} of {total}</span>
        </div>
      )}
      {groups.map(({ type, periods }, index) => (
        <div className="desk-feedback-group" key={index}>
          <h3>{type}</h3>
          <dl>
            {periods.map(({ label, status }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd data-status={status}>
                  {status === "Submitted" && <CircleCheck size="1.15em" />}
                  {status === "Pending" && <Clock3 size="1.15em" />}
                  {status}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </section>
  );
}
