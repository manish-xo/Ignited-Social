import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "../../lib/format";
import type { BillingPageData, SubscriptionLine } from "../../lib/types";
import {
  PanelHeading,
  StatusPill,
  gtd,
  gtdBare,
  gth,
  gtr,
  money,
  table,
  tableWrap,
  tbody,
  thead,
} from "./parts";

/** The month a payment pays for: PayPal bills monthly from the payment date. */
const periodOf = (iso: string) => {
  const end = new Date(iso);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return `${formatDate(iso)} – ${formatDate(end.toISOString())}`;
};

/** A PDF for every paid payment, newest first. */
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
  return (
    <>
      <PanelHeading
        id="invoices-title"
        title="Invoices"
        subtitle="Download a PDF for your records."
        className="mb-5"
      />

      {data.invoices.length === 0 ? (
        <p className="rounded-2xl bg-subtle-bg p-5 text-sm text-secondary">
          {main?.inTrial
            ? "No invoices yet. Your first one appears here after the free trial's first payment."
            : "No invoices yet. Each payment's invoice appears here once PayPal processes it."}
        </p>
      ) : (
        <div className={tableWrap}>
          <table className={cn(table, "min-w-190")}>
            <thead className={thead}>
              <tr>
                <th scope="col" className={gth}>
                  Invoice
                </th>
                <th scope="col" className={gth}>
                  Issued
                </th>
                <th scope="col" className={gth}>
                  Billing period
                </th>
                <th scope="col" className={gth}>
                  Plan
                </th>
                <th scope="col" className={cn(gth, "text-right")}>
                  Amount
                </th>
                <th scope="col" className={gth}>
                  Status
                </th>
                <th scope="col" className={gth}>
                  <span className="sr-only">Download</span>
                </th>
              </tr>
            </thead>
            <tbody className={tbody}>
              {data.invoices.map((inv) => (
                <tr key={inv.id} className={gtr}>
                  <td
                    data-label="Invoice"
                    className={cn(gtd, "font-semibold text-ink")}
                  >
                    {inv.number}
                  </td>
                  <td data-label="Issued" className={cn(gtd, "text-ink")}>
                    {formatDate(inv.date)}
                  </td>
                  <td
                    data-label="Billing period"
                    className={cn(gtd, "text-secondary")}
                  >
                    {periodOf(inv.date)}
                  </td>
                  <td data-label="Plan" className={cn(gtd, "text-secondary")}>
                    {inv.description}
                  </td>
                  <td
                    data-label="Amount"
                    className={cn(
                      gtd,
                      "text-right font-semibold tabular-nums text-ink",
                    )}
                  >
                    {money(inv.amount, inv.currency)}
                  </td>
                  <td data-label="Status" className={gtd}>
                    <StatusPill tone="ok">Paid</StatusPill>
                  </td>
                  <td className={cn(gtd, gtdBare, "w-px text-right")}>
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
                        "inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-action-tint-bg px-2.5 text-[13px] font-semibold text-action-hover outline-none transition-colors duration-150 hover:bg-action-tint focus-visible:ring-2 focus-visible:ring-action",
                        demo && "pointer-events-none opacity-60",
                      )}
                    >
                      <Download size={15} aria-hidden />
                      PDF
                      <span className="sr-only">
                        for invoice {inv.number}, {formatDate(inv.date)}
                      </span>
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
