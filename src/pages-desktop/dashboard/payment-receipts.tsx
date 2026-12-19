import { useMemo, useState } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { isValid, parse } from "date-fns";
import { ChevronRight, Receipt as ReceiptIcon, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getPaymentReceipts, type Receipt } from "@/lib/features";
import { ErrorDisplay } from "@/components/error-display";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { OfflineDisplay } from "@/components/offline-display";
import { isNetworkError } from "@/lib/utils";
import { useOfflineData } from "@/hooks/use-offline-data";
import { AcademicListSkeleton, RecordFilter } from "@/components/AcademicRecords";
import { DirectorySearch, Field } from "@/components/StudentDirectory";
import { Button } from "@/components/ui/button";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2,
});

function paymentDate(value: string) {
  for (const pattern of ["d-MMM-yyyy", "d-MM-yyyy", "d/MM/yyyy", "yyyy-MM-dd"]) {
    const date = parse(value.trim(), pattern, new Date(0));
    if (isValid(date)) return date;
  }
  return null;
}

function ReceiptRow({ item }: { item: Receipt }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,auto)_auto] items-center gap-x-3 gap-y-1 px-4 py-4 text-left text-sm wrap-anywhere hover:bg-muted/60 sm:grid-cols-[2fr_1fr_1fr_auto] sm:px-6 sm:py-5">
        <span className="flex min-w-0 items-center gap-3 font-semibold text-(--record-ink)">
          <ReceiptIcon className="hidden size-5 shrink-0 sm:block" />#{item.receiptNumber}
        </span>
        <span className="text-xs text-(--record-sub) max-sm:row-start-2 sm:text-sm">{item.date || "—"}</span>
        <strong className="text-right tabular-nums max-sm:row-span-2 max-sm:row-start-1 max-sm:col-start-2">{currency.format(item.amount)}</strong>
        <ChevronRight className="size-4 text-(--record-sub) max-sm:row-span-2 max-sm:row-start-1 max-sm:col-start-3" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-sm" />
        <Dialog.Viewport className="fixed inset-0 z-50 grid place-items-center overflow-auto p-4">
          <Dialog.Popup className="records relative w-full max-w-md overflow-hidden rounded-3xl liquid-glass text-card-foreground outline-none">
            <div className="bg-(--tone-2) p-6">
              <Dialog.Close aria-label="Close receipt" className="absolute top-4 right-4 rounded-full bg-card p-2 hover:bg-muted"><X className="size-4" /></Dialog.Close>
              <Dialog.Title className="pr-9 text-lg font-bold">Receipt details</Dialog.Title>
              <Dialog.Description className="mt-5 text-sm">Amount paid</Dialog.Description>
              <p className="mt-1 text-3xl font-bold wrap-anywhere tabular-nums">{currency.format(item.amount)}</p>
            </div>
            <dl className="grid grid-cols-2 gap-5 border-t border-dashed p-6">
              <Field label="Receipt number" value={item.receiptNumber} copy className="col-span-full" />
              <Field label="Receipt ID" value={item.receiptId} copy className="col-span-full" />
              <Field label="Payment date" value={item.date} />
              <Field label="Campus code" value={item.campusCode} />
              <Field label="Registration ID" value={item.regNo} />
              <Field label="Application number" value={item.applNo} />
            </dl>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default function PaymentReceiptsPage() {
  const { loading: authLoading } = useAuth();
  const isOnline = useOnlineStatus();
  const { data: rawData, loading, error, retry: load } = useOfflineData<Receipt[]>({
    cacheKey: "deskly::cache::payment_receipts",
    fetcher: getPaymentReceipts,
    transform: (data) => data.filter((r) => r.receiptNumber.trim().toUpperCase() !== "RECEIPT NUMBER"),
  });
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("ALL");
  const receipts = useMemo(() => (rawData ?? [])
    .map(item => ({ item, date: paymentDate(item.date) }))
    .sort((a, b) => (b.date?.getTime() ?? -Infinity) - (a.date?.getTime() ?? -Infinity)), [rawData]);
  const years = [...new Set(receipts.flatMap(({ date }) => date ? [String(date.getFullYear())] : []))];
  const activeYear = years.includes(year) ? year : "ALL";
  const search = query.trim().toLowerCase();
  const filtered = receipts.filter(({ item, date }) =>
    (activeYear === "ALL" || String(date?.getFullYear()) === activeYear) &&
    [item.receiptNumber, item.receiptId, item.date, item.amount, currency.format(item.amount)]
      .join(" ").toLowerCase().includes(search));
  const total = receipts.reduce((sum, { item }) => sum + item.amount, 0);
  const latest = receipts[0];
  const student = rawData?.[0];

  const showOffline = !rawData && !loading && (isOnline === false || isNetworkError(error, isOnline));

  if (showOffline) {
    return <OfflineDisplay onRetry={load} />;
  }

  if (authLoading || (loading && !rawData)) {
    return <AcademicListSkeleton page="payments" />;
  }

  if (error && !rawData) {
    return (
      <div className="flex h-full items-center justify-center">
        <ErrorDisplay message={error} onRetry={load} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-foreground">Payments</h1>
        <DirectorySearch label="Search receipt, date or amount" value={query} onChange={setQuery} />
      </div>
      {error && !isNetworkError(error, isOnline) && (
        <div role="alert" className="rounded-2xl bg-card text-card-foreground p-4 shadow-xs text-center text-sm">
          Showing saved receipts. {error}{" "}
          <button type="button" onClick={load} className="text-record-ink font-semibold underline cursor-pointer">Retry</button>
        </div>
      )}
      {student ? (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(16rem,28%)_minmax(0,1fr)]">
          <aside className="overflow-hidden rounded-3xl liquid-glass text-card-foreground">
            <div className="bg-(--tone-2) p-5 sm:p-6">
              <h2 className="text-sm font-semibold">Total paid · All receipts</h2>
              <p className="my-2 text-3xl font-bold tracking-tight wrap-anywhere tabular-nums">{currency.format(total)}</p>
              <p className="text-xs text-(--record-sub)">{receipts.length} {receipts.length === 1 ? "receipt" : "receipts"} · Latest payment {latest?.date ? latest.item.date : "—"}</p>
            </div>
            <dl className="grid grid-cols-2 gap-5 p-5 sm:grid-cols-3 sm:p-6 lg:grid-cols-1">
              <Field label="Registration ID" value={student.regNo} />
              <Field label="Application number" value={student.applNo} />
              <Field label="Campus code" value={student.campusCode} />
            </dl>
          </aside>
          <section className="min-w-0 overflow-hidden rounded-3xl liquid-glass text-card-foreground">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
              <h2 className="font-bold">Receipt history <span role="status" className="ml-1 text-sm font-medium text-(--record-sub)">{filtered.length}</span></h2>
              {!!years.length && (
                <div className="*:h-10 *:gap-3 *:rounded-xl *:bg-card">
                  <RecordFilter label="All years" options={years} value={activeYear} onChange={setYear} />
                </div>
              )}
            </div>
            {filtered.length ? (
              <>
                <div className="hidden grid-cols-[2fr_1fr_1fr_auto] gap-3 bg-muted/60 px-6 py-3 text-xs font-semibold text-(--record-sub) sm:grid">
                  <span>Receipt number</span><span>Payment date</span><span className="text-right">Amount paid</span><span className="w-4" />
                </div>
                <ul className="divide-y">
                  {filtered.map(({ item }, i) => (
                    <li key={item.receiptId || item.receiptNumber + i}><ReceiptRow item={item} /></li>
                  ))}
                </ul>
              </>
            ) : (
              <div className="border-t p-6 text-center text-sm">
                No receipts match these filters.
                <Button variant="link" onClick={() => { setYear("ALL"); setQuery(""); }}>Clear filters</Button>
              </div>
            )}
          </section>
        </div>
      ) : <p className="rounded-2xl bg-card text-card-foreground p-6 shadow-xs text-center text-sm">No payment receipts are available.</p>}
    </div>
  );
}
