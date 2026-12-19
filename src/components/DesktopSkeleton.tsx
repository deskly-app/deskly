import { Skeleton } from "@/components/ui/skeleton";

export function DesktopSkeleton({
  rows = 3,
  label = "Loading",
  className = "",
}: {
  rows?: number;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={`grid w-full min-w-0 content-evenly gap-3 py-3 ${className}`}
      role="status"
      aria-label={label}
      aria-busy="true"
    >
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton
          key={i}
          className={
            i === 0
              ? "h-5 w-[54%] rounded-lg"
              : (i + 1) % 3 === 0
                ? "h-3.5 w-[70%] rounded-lg"
                : "h-3.5 w-[85%] rounded-lg"
          }
        />
      ))}
    </div>
  );
}
