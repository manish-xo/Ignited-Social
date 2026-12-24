import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "../../lib/format";
import type { BillingPageData, SubscriptionLine } from "../../lib/types";
import { StatusChip } from "../ui";
import { PanelHeading, money } from "./parts";

export const th =
  "border-b border-border pb-2.5 text-left text-xs font-semibold text-muted";
export const td = "border-b border-hairline py-3.5 align-middle";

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
      <PanelHeading id="invoices-title" title="Invoices" className="mb-5" />

      {data.invoices.length === 0 ? (
        <p className="rounded-2xl bg-subtle-bg p-5 text-sm text-secondary">
          {main?.inTrial
            ? "No invoices yet. Your first one appears here after the free trial's first payment."
            : "No invoices yet. Each payment's invoice appears here once PayPal processes it."}
        </p>
      ) : (
        <table className="w-full border-collapse text-sm [&_tr:last-child>td]:border-0">
          <thead>
            <tr>
              <th scope="col" className={th}>
                Date
              </th>
              <th scope="col" className={cn(th, "max-sm:hidden")}>
                Plan
              </th>
              <th scope="col" className={th}>
                Amount
              </th>
              <th scope="col" className={th}>
                Status
              </th>
              <th scope="col" className={cn(th, "text-right")}>
                <span className="sr-only">Download</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.invoices.map((inv) => (
              <tr key={inv.id}>
                <td className={cn(td, "pr-3")}>
                  <p className="font-semibold text-ink">
                    {formatDate(inv.date)}
                  </p>
                  <p className="text-xs text-muted">{inv.number}</p>
                </td>
                <td className={cn(td, "pr-3 text-secondary max-sm:hidden")}>
                  {inv.description}
                </td>
                <td
                  className={cn(td, "pr-3 font-semibold tabular-nums text-ink")}
                >
                  {money(inv.amount, inv.currency)}
                </td>
                <td className={cn(td, "pr-3")}>
                  <StatusChip status="paid" className="text-xs" />
                </td>
                <td className={cn(td, "text-right")}>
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
                    <Download size={14} aria-hidden />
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
      )}
    </>
  );
}
