import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function DirectoryHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="record-toolbar">
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export function DirectorySearch({ value, onChange, label }: {
  value: string; onChange: (query: string) => void; label: string;
}) {
  return (
    <div className="relative w-full sm:w-80">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-(--record-sub)" />
      <Input aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)}
        className="px-10 shadow-none placeholder:text-(--record-sub)" />
      {value && <Button variant="ghost" size="icon" aria-label="Clear search" onClick={() => onChange("")}
        className="absolute inset-y-0 right-1 z-10 my-auto rounded-full"><X /></Button>}
    </div>
  );
}

export function DirectoryLoading({ label, rows = false }: { label: string; rows?: boolean }) {
  return (
    <div className="grid gap-5" aria-busy="true" aria-label={label} role="status" data-plain>
      <Skeleton className="h-9 w-1/3 rounded-xl bg-card" />
      <div className={cn("grid gap-4", !rows && "md:grid-cols-2")}>
        {Array.from({ length: rows ? 5 : 4 }, (_, i) => (
          <Card key={i} className="rounded-2xl ring-0">
            <CardContent className="flex items-center gap-5">
              <Skeleton className={cn("size-14 rounded-xl", !rows && "size-24")} />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-4 w-1/2 rounded" />
                <Skeleton className="h-3 w-3/4 rounded" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function Portrait({ photo, name, className }: { photo?: string; name: string; className?: string }) {
  const [failed, setFailed] = useState("");
  const raw = photo?.trim() || "";
  const src = /^[A-Za-z0-9+/=]+$/.test(raw) ? `data:image/jpeg;base64,${raw}` :
    raw.replace(/^data:jpg;base64,/, "data:image/jpeg;base64,");
  const initials = name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  return (
    <div className={cn("grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-(--tone-2) text-2xl font-bold text-card-foreground", className)}>
      {src && failed !== src
        ? <img className="size-full object-cover object-top" src={src} alt={name} onError={() => setFailed(src)} />
        : <span aria-hidden="true">{initials || "—"}</span>}
    </div>
  );
}

function CopyValue({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const id = setTimeout(() => setStatus(""), 2000);
    return () => clearTimeout(id);
  }, [status]);
  return (
    <Button variant="ghost" size="icon" title={status || `Copy ${label}`} aria-label={status || `Copy ${label}`}
      className="shrink-0 rounded-lg text-(--record-ink)" onClick={async () => {
        try { await navigator.clipboard.writeText(value); setStatus("Copied"); }
        catch { setStatus("Copy failed"); }
      }}>
      {status === "Copied" ? <Check /> : status ? <X /> : <Copy />}
      <span className="sr-only" role="status">{status}</span>
    </Button>
  );
}

export function Field({ label, value, copy, className }: {
  label: string; value?: string; copy?: boolean; className?: string;
}) {
  const text = value?.trim();
  return (
    <div className={cn("relative min-w-0", copy && text && text !== "-" && "pr-10", className)}>
      <dt className="text-xs font-medium text-(--record-sub)">{label}</dt>
      <dd className="mt-1 select-text text-sm font-semibold leading-snug wrap-anywhere">
        {text || "—"}
        {copy && text && text !== "-" && (
          <span className="absolute right-0 top-1/2 -translate-y-1/2">
            <CopyValue label={label} value={text} />
          </span>
        )}
      </dd>
    </div>
  );
}
