import { Fragment } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate, formatMoney } from "../../lib/format";
import type { Payment } from "../../lib/types";
import { StatusChip } from "../ui";
import RequestRefund from "./RequestRefund";

const th = "pb-2.5 pr-3 text-left text-[12.5px] font-medium text-muted";
const td =
  "border-b border-hairline py-4 pr-3 sm:py-[15px] max-sm:border-0 max-sm:p-0";

const hasRefundRow = (p: Payment) =>
  p.status === "pending" || !!(p.refundableSubscriptionId || p.refundNote);

export default function PaymentHistoryCard({
  payments,
  paypalReachable,
  paypalManageUrl,
}: {
  payments: Payment[];
  paypalReachable: boolean;
  paypalManageUrl: string;
}) {
  return (
    <section
      aria-labelledby="payments-title"
      className="dash-card min-w-0 p-4 sm:p-[18px]"
    >
      <div className="px-1 sm:px-2">
        <h2
          id="payments-title"
          className="text-xl font-bold leading-tight tracking-[-0.028em] text-ink"
        >
          Payment history
        </h2>
        <p className="mt-0.5 text-[13.5px] text-secondary">
          Receipts for every payment are in{" "}
          <a
            href={paypalManageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded font-semibold text-action-hover underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-action"
          >
            your PayPal account
          </a>
          .
        </p>
      </div>

      {!paypalReachable && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-warning-bg p-3.5 text-sm text-warning-ink">
          <AlertCircle size={16} className="shrink-0" aria-hidden />
          We couldn&apos;t reach PayPal just now, so some details may be
          missing. Refresh in a minute.
        </p>
      )}

      {payments.length === 0 ? (
        paypalReachable && (
          <p className="mt-4 rounded-[18px] bg-subtle-bg p-5 text-sm text-secondary">
            No payments yet. Your first one shows up here once PayPal processes
            it.
          </p>
        )
      ) : (
        <div className="mt-5 px-1 sm:px-2">
          <table className="w-full border-collapse text-sm">
            <thead className="max-sm:hidden">
              <tr className="border-b border-hairline">
                <th className={th}>For</th>
                <th className={th}>Date</th>
                <th className={th}>Status</th>
                <th className={cn(th, "pr-0 text-right")}>Amount</th>
              </tr>
            </thead>
            {/* On phones each payment is two lines: what and how much, then
                when and its status. */}
            <tbody>
              {payments.map((p) => (
                <Fragment key={p.id}>
                  <tr
                    className={cn(
                      "max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-1 max-sm:border-b max-sm:border-hairline max-sm:py-3.5 max-sm:last:border-0 sm:[&:last-child>td]:border-0",
                      // The line goes under its refund row instead.
                      hasRefundRow(p) &&
                        "max-sm:border-0 max-sm:pb-1 sm:[&>td]:border-0 sm:[&>td]:pb-1",
                    )}
                  >
                    <td
                      className={cn(td, "font-semibold text-ink max-sm:truncate")}
                    >
                      {p.description}
                    </td>
                    <td
                      className={cn(
                        td,
                        "text-secondary max-sm:row-start-2 max-sm:text-[13px]",
                      )}
                    >
                      {formatDate(p.date)}
                    </td>
                    <td
                      className={cn(
                        td,
                        "max-sm:col-start-2 max-sm:row-start-2 max-sm:text-right",
                      )}
                    >
                      <StatusChip status={p.status} className="text-[12px]" />
                    </td>
                    <td
                      className={cn(
                        td,
                        "pr-0 text-right font-semibold tabular-nums text-ink max-sm:col-start-2 max-sm:row-start-1",
                      )}
                    >
                      {formatMoney(p.amount, p.currency)}
                    </td>
                  </tr>
                  {hasRefundRow(p) && (
                    <tr className="border-b border-hairline last:border-0 max-sm:block">
                      <td
                        colSpan={4}
                        className="pb-4 text-[13px] text-secondary max-sm:block"
                      >
                        {p.status === "pending" ? (
                          "A refund will be available once the payment is confirmed."
                        ) : p.refundableSubscriptionId ? (
                          <RequestRefund
                            subscriptionId={p.refundableSubscriptionId}
                          />
                        ) : (
                          <>Our answer on your refund: {p.refundNote}</>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
