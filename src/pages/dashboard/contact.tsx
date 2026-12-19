import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { getContactInfo, ContactDetail } from "@/lib/features";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useOfflineData } from "@/hooks/use-offline-data";

import { ErrorDisplay } from "@/components/error-display";
import { RecordSearch, RecordsSkeleton } from "@/components/AcademicRecords";
import { Copy, Check, Building2, Mail } from "lucide-react";

function ContactCard({ contact }: { contact: ContactDetail }) {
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
      await openUrl(`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(contact.email)}`);
    } catch {
      setStatus("Could not open Gmail. Copy the address instead.");
    }
  }

  return (
    <article className="record-card contact-card">
      <div className="contact-heading">
        <Building2 aria-hidden="true" />
        <h2>{contact.department}</h2>
      </div>
      {contact.description && <p>{contact.description}</p>}
      <div className="contact-actions">
        <button className="contact-copy" disabled={!contact.email} onClick={copy}
          aria-label={`Copy ${contact.email}`} title="Copy email address">
          {contact.email || "Email unavailable"}
          {status === "Copied" ? <Check size="1.2em" /> : <Copy size="1.2em" />}
        </button>
        <button className="record-action" disabled={!contact.email} onClick={compose}
          aria-label={`Compose email to ${contact.department} in Gmail`} title="Compose in Gmail">
          <Mail size="1.25em" /> Gmail
        </button>
      </div>
      <span role="status" className="contact-status">{status}</span>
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
      <div data-plain className="flex h-full items-center justify-center">
        <ErrorDisplay title="Contacts Unavailable" message={error} onRetry={fetchContacts} />
      </div>
    );
  }

  if (authLoading || (loading && !contacts)) return <RecordsSkeleton page="contacts" metrics={0} />;

  return (
    <div className="desk-page records">
      <div className="record-toolbar">
        <div>
          <h1>Contacts</h1>
          <p role="status" className="record-caption">
            {query.trim()
              ? `${filtered.length} ${filtered.length === 1 ? "result" : "results"} for “${query.trim()}”`
              : `University email directory · ${filtered.length} ${filtered.length === 1 ? "department" : "departments"}`}
          </p>
        </div>
        <div className="record-tools">
          <RecordSearch value={query} onChange={setQuery} placeholder="Search departments or emails" />
        </div>
      </div>
      {filtered.length ? (
        <div className="record-grid">
          {filtered.map(contact => <ContactCard key={`${contact.department}-${contact.email}`} contact={contact} />)}
        </div>
      ) : (
        <div className="record-note">
          {query.trim() ? <>No matching departments. <button onClick={() => setQuery("")}>Clear search</button></>
            : <>No department contacts available. <button onClick={fetchContacts}>Retry</button></>}
        </div>
      )}
    </div>
  );
}
