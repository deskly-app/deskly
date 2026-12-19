import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getContactInfo, ContactDetail } from "@/lib/features";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useOfflineData } from "@/hooks/use-offline-data";

import { ErrorDisplay } from "@/components/error-display";
import { RecordSearch, RecordsSkeleton } from "@/components/AcademicRecords";
import { Copy, Check, Building2, Mail } from "lucide-react";

const ICON_TONES = ["bg-tone-1", "bg-tone-2", "bg-tone-3", "bg-tone-4"] as const;

function ContactCard({ contact, index }: { contact: ContactDetail; index: number }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2400);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(contact.email);
      setStatus("Copied");
    } catch {
      setStatus("Could not copy. Select the address to copy it manually.");
    }
  }

  async function compose() {
    try {
      await openUrl(
        `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contact.email)}`
      );
    } catch {
      setStatus("Could not open Gmail. Copy the address instead.");
    }
  }

  return (
    <article className="flex flex-col gap-3.5 min-w-0 break-words rounded-2xl liquid-glass text-card-foreground p-5 text-sm">
      <div className="flex items-center gap-3 min-w-0">
        <span
          className={`p-2.5 rounded-xl shrink-0 text-foreground ${ICON_TONES[index % 4]}`}
          aria-hidden="true"
        >
          <Building2 className="w-4 h-4" />
        </span>
        <h2 className="text-base font-bold leading-snug tracking-tight text-card-foreground">
          {contact.department}
        </h2>
      </div>
      {contact.description && (
        <p className="text-xs sm:text-[13px] text-record-sub leading-relaxed">
          {contact.description}
        </p>
      )}
      <div className="flex items-center justify-between flex-wrap gap-2.5 mt-auto border-t border-divider pt-3.5 text-xs">
        <button
          type="button"
          disabled={!contact.email}
          onClick={copy}
          aria-label={`Copy ${contact.email}`}
          title="Copy email address"
          className="flex items-center gap-1.5 min-w-0 text-left font-semibold text-record-ink hover:underline select-text cursor-pointer disabled:opacity-50"
        >
          <span className="truncate">{contact.email || "Email unavailable"}</span>
          {status === "Copied" ? (
            <Check className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Copy className="w-3.5 h-3.5 shrink-0" />
          )}
        </button>
        <button
          type="button"
          disabled={!contact.email}
          onClick={compose}
          aria-label={`Compose email to ${contact.department} in Gmail`}
          title="Compose in Gmail"
          className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-record-fill text-primary-foreground hover:bg-primary-hover text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Mail className="w-3.5 h-3.5" /> Gmail
        </button>
      </div>
      {status && (
        <span role="status" className="text-xs text-record-sub">
          {status}
        </span>
      )}
    </article>
  );
}

export default function ContactPage() {
  const { loading: authLoading } = useAuth();
  const {
    data: contacts,
    loading,
    error,
    retry: fetchContacts,
  } = useOfflineData<ContactDetail[]>({
    cacheKey: "deskly::cache::contact_info",
    fetcher: getContactInfo,
  });

  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!contacts) return [];
    if (!query.trim()) return contacts;
    const q = query.trim().toLowerCase();
    return contacts.filter(
      (c) =>
        c.department.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q)
    );
  }, [contacts, query]);

  if (error && !contacts) {
    return (
      <div className="flex h-full items-center justify-center">
        <ErrorDisplay title="Contacts Unavailable" message={error} onRetry={fetchContacts} />
      </div>
    );
  }

  if (authLoading || (loading && !contacts)) {
    return <RecordsSkeleton page="contacts" metrics={0} />;
  }

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">
            Contacts
          </h1>
          <p role="status" className="text-xs sm:text-sm text-record-sub mt-1">
            {query.trim()
              ? `${filtered.length} ${filtered.length === 1 ? "result" : "results"} for “${query.trim()}”`
              : `University email directory · ${filtered.length} ${filtered.length === 1 ? "department" : "departments"}`}
          </p>
        </div>
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <RecordSearch
            value={query}
            onChange={setQuery}
            placeholder="Search departments or emails"
          />
        </div>
      </div>

      {filtered.length ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((contact, index) => (
            <ContactCard
              key={`${contact.department}-${contact.email}`}
              contact={contact}
              index={index}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-card text-card-foreground p-6 sm:p-8 shadow-xs text-center text-sm text-muted-foreground">
          {query.trim() ? (
            <>
              No matching departments.{" "}
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-record-ink font-semibold underline cursor-pointer"
              >
                Clear search
              </button>
            </>
          ) : (
            <>
              No department contacts available.{" "}
              <button
                type="button"
                onClick={fetchContacts}
                className="text-record-ink font-semibold underline cursor-pointer"
              >
                Retry
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
