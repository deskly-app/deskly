import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function DirectoryHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between flex-wrap gap-3">
      <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">{title}</h1>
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

export function DirectoryLoading({
  label,
  rows = false,
  variant,
}: {
  label: string;
  rows?: boolean;
  variant?: "profile" | "faculty" | "od" | "curriculum" | "courses";
}) {
  const mode = variant ?? (rows ? "courses" : "faculty");

  if (mode === "profile") {
    return (
      <div className="flex flex-col gap-4 min-w-0" aria-busy="true" aria-label={label} role="status">
        <Skeleton className="h-8 w-40 rounded-xl" />
        {/* Hero Card */}
        <div className="rounded-3xl liquid-glass p-5 sm:p-7 grid items-center gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex items-center gap-5">
            <Skeleton className="size-24 sm:size-32 rounded-2xl shrink-0" />
            <div className="space-y-2.5 flex-1">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-7 w-3/4 rounded-lg" />
              <Skeleton className="h-4 w-2/3 rounded" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="space-y-1.5">
                <Skeleton className="h-3 w-28 rounded" />
                <Skeleton className="h-5 w-36 rounded" />
              </div>
            ))}
          </div>
        </div>
        {/* Personal & Proctor 2-column Cards */}
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }, (_, cardIdx) => (
            <div key={cardIdx} className="rounded-3xl liquid-glass p-5 sm:p-7 space-y-6">
              <div className="flex items-center gap-3">
                <Skeleton className="size-5 rounded-md" />
                <Skeleton className="h-6 w-36 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-5">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="space-y-1.5">
                    <Skeleton className="h-3 w-24 rounded" />
                    <Skeleton className="h-4 w-32 rounded" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "od") {
    return (
      <div className="flex flex-col gap-4 min-w-0" aria-busy="true" aria-label={label} role="status">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <Skeleton className="h-8 w-36 rounded-xl" />
          <Skeleton className="h-10 w-full sm:w-80 rounded-xl" />
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[1fr_3fr]">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
            <div className="space-y-3 rounded-2xl p-5 bg-tone-1">
              <Skeleton className="h-4 w-24 rounded" />
              <Skeleton className="h-8 w-16 rounded-lg" />
            </div>
            <div className="space-y-3 rounded-2xl p-5 bg-tone-2">
              <Skeleton className="h-4 w-28 rounded" />
              <Skeleton className="h-8 w-16 rounded-lg" />
            </div>
          </div>
          <div className="rounded-3xl liquid-glass overflow-hidden">
            <div className="flex items-center justify-between border-b border-divider p-5 sm:px-6">
              <Skeleton className="h-6 w-40 rounded-lg" />
              <Skeleton className="h-4 w-24 rounded" />
            </div>
            <div className="divide-y divide-divider px-5 sm:px-6">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="grid gap-3 py-5 md:grid-cols-[1fr_2fr_1fr] md:items-center">
                  <Skeleton className="h-4 w-28 rounded" />
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-3/4 rounded" />
                    <Skeleton className="h-3.5 w-1/2 rounded" />
                  </div>
                  <div className="flex md:justify-end">
                    <Skeleton className="h-6 w-24 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "curriculum") {
    return (
      <div className="flex flex-col gap-4 min-w-0" aria-busy="true" aria-label={label} role="status">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <Skeleton className="h-8 w-52 rounded-xl" />
          <Skeleton className="h-4 w-24 rounded" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="rounded-3xl liquid-glass p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-8 w-16 rounded-xl" />
                <Skeleton className="size-5 rounded-md" />
              </div>
              <Skeleton className="h-6 w-3/4 rounded-lg" />
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Skeleton className="h-3.5 w-16 rounded" />
                  <Skeleton className="h-3.5 w-20 rounded" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "courses") {
    return (
      <div className="flex flex-col gap-4 min-w-0" aria-busy="true" aria-label={label} role="status">
        <Skeleton className="h-4 w-28 rounded" />
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-8 w-56 rounded-xl" />
            <Skeleton className="h-4 w-40 rounded" />
          </div>
          <div className="flex gap-3 w-full sm:w-auto">
            <Skeleton className="h-10 w-full sm:w-72 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>
        <div className="rounded-3xl liquid-glass overflow-hidden">
          <div className="bg-muted/60 px-6 py-3.5 flex justify-between gap-4">
            <Skeleton className="h-4 w-32 rounded" />
            <Skeleton className="h-4 w-24 rounded" />
            <Skeleton className="h-4 w-20 rounded" />
          </div>
          <div className="divide-y divide-divider px-6">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-4">
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-24 rounded" />
                  <Skeleton className="h-5 w-2/3 rounded" />
                </div>
                <Skeleton className="h-4 w-24 rounded" />
                <Skeleton className="h-4 w-12 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 min-w-0" aria-busy="true" aria-label={label} role="status">
      <Skeleton className="h-8 w-44 rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="rounded-3xl py-0 ring-0 overflow-hidden">
            <div className="flex items-center gap-5 bg-tone-2 p-5 sm:p-7">
              <Skeleton className="size-24 sm:size-28 rounded-2xl shrink-0" />
              <div className="flex-1 space-y-2.5">
                <Skeleton className="h-6 w-28 rounded-full" />
                <Skeleton className="h-6 w-3/4 rounded-lg" />
                <Skeleton className="h-4 w-1/2 rounded" />
              </div>
            </div>
            <CardContent className="p-5 sm:p-7 grid grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-20 rounded" />
                <Skeleton className="h-4 w-28 rounded" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-20 rounded" />
                <Skeleton className="h-4 w-24 rounded" />
              </div>
              <div className="col-span-2 border-t border-divider pt-4 space-y-1.5">
                <Skeleton className="h-3 w-24 rounded" />
                <Skeleton className="h-4 w-52 rounded" />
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
