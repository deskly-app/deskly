import { Search, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function RecordSearch({ value, onChange }: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="record-search">
      <Search size="1.2em" aria-hidden="true" />
      <input
        aria-label="Search by course code or title"
        placeholder="Search code or title..."
        value={value}
        onChange={event => onChange(event.target.value)}
      />
      {value && (
        <button aria-label="Clear search" onClick={() => onChange("")}><X size="1.2em" /></button>
      )}
    </div>
  );
}

export function RecordFilter({ label, options, value, onChange }: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent className="rounded-xl">
        <SelectItem value="ALL">{label}</SelectItem>
        {options.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function RecordsSkeleton({ page, metrics }: { page: string; metrics: number }) {
  return (
    <div className="desk-page records" role="status" aria-label={`Loading ${page}`} aria-busy="true">
      <div className="desk-loading"><div className="h-7 w-1/3" /></div>
      <div className={`record-summary ${page}-summary desk-loading`}>
        {Array.from({ length: metrics }, (_, i) => <div className="h-16" key={i} />)}
      </div>
      <div className="record-grid desk-loading">
        {Array.from({ length: 6 }, (_, i) => (
          <div className="record-card" key={i}>
            <div className="h-4 w-1/3" /><div className="h-6 w-3/4" />
            <div className="h-4 w-1/2" /><div className="h-5" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyRecords({ label, filtered, reset }: {
  label: string;
  filtered: boolean;
  reset: () => void;
}) {
  return (
    <div className="desk-sheet text-center space-y-2" role="status">
      <p>{filtered ? "No courses match these filters." : label}</p>
      {filtered && <button className="text-primary font-semibold" onClick={reset}>Clear filters</button>}
    </div>
  );
}
