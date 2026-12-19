export function DesktopSkeleton({ rows = 3, label = "Loading", className = "" }: {
  rows?: number; label?: string; className?: string;
}) {
  return (
    <div className={`desk-skeleton ${className}`} role="status" aria-label={label} aria-busy="true">
      {Array.from({ length: rows }, (_, i) => <i key={i} />)}
    </div>
  );
}
