import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "../../lib/format";
import type { BillingPageData, SubscriptionLine } from "../../lib/types";
import { BillingCard, money } from "./parts";

const short = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const addMonth = (iso: string) => {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString();
};

const th =
  "pb-2.5 pr-3 text-left text-[11px] font-semibold uppercase tracking-[0.07em] text-secondary";

/** The next charge, then a PDF for every paid payment. */
export default function InvoicesCard({
  data,
  main,
  demo = false,
}: {
  data: BillingPageData;
  main: SubscriptionLine | undefined;
  /** Preview page: no PDFs to download. */
  demo?: boolean;
}) {
  const upcoming =
    main?.status === "ACTIVE" && !main.problem && main.nextBillingDate
      ? {
          amount: data.monthlyTotal,
          date: main.nextBillingDate,
          period: `${short(main.nextBillingDate)} – ${short(addMonth(main.nextBillingDate))}`,
        }
      : null;

  return (
    <BillingCard id="invoices-title" title="Invoices">
      {upcoming && (
        <div className="mt-3 rounded-2xl border border-dashed border-action/45 bg-action-tint-bg px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-action-active">
            Upcoming invoice
          </p>
          <p className="mt-1 text-[17px] font-bold tracking-[-0.02em] text-ink">
            {money(upcoming.amount)} on {formatDate(upcoming.date)}
          </p>
          <p className="mt-0.5 text-[13px] text-secondary">
            {data.plan?.name ?? "Plan"} · {upcoming.period}
          </p>
        </div>
      )}

      {data.invoices.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-subtle-bg p-5 text-sm text-secondary">
          {main?.inTrial
            ? "No invoices yet. Your first one appears here after the free trial's first payment."
            : "No invoices yet. Each payment's invoice appears here once PayPal processes it."}
        </p>
      ) : (
        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-hairline">
              <th className={th}>Invoice</th>
              <th className={cn(th, "max-sm:hidden")}>Date</th>
              <th className={th}>Amount</th>
              <th className={cn(th, "pr-0")}>
                <span className="sr-only">Download</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.invoices.map((inv) => (
              <tr
                key={inv.id}
                className="border-b border-hairline last:border-0"
              >
                <td className="py-2.5 pr-3">
                  <p className="font-semibold text-ink">{inv.number}</p>
                  <p className="text-xs text-secondary">
                    {inv.description}
                    <span className="sm:hidden"> · {formatDate(inv.date)}</span>
                  </p>
                </td>
                <td className="py-2.5 pr-3 text-secondary max-sm:hidden">
                  {formatDate(inv.date)}
                </td>
                <td className="py-2.5 pr-3 font-semibold tabular-nums text-ink">
                  {money(inv.amount, inv.currency)}
                </td>
                <td className="py-2.5 text-right">
                  <a
                    href={
                      demo
                        ? undefined
                        : `/api/billing/invoices/${encodeURIComponent(inv.id)}`
                    }
                    download={
                      demo ? undefined : `Ignited-Social-${inv.number}.pdf`
                    }
                    aria-disabled={demo || undefined}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-lg bg-action-tint-bg px-2.5 text-xs font-semibold text-action-active outline-none transition-colors duration-150 hover:bg-action-tint focus-visible:ring-2 focus-visible:ring-action",
                      demo && "pointer-events-none opacity-60",
                    )}
                  >
                    <Download size={13} aria-hidden />
                    PDF
                    <span className="sr-only">for invoice {inv.number}</span>
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </BillingCard>
  );
}
