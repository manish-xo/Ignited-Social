import { Fragment } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "../../lib/format";
import type { Payment } from "../../lib/types";
import { StatusChip } from "../ui";
import { th, td } from "./InvoicesCard";
import { PanelHeading, money } from "./parts";
import RequestRefund from "./RequestRefund";

const hasRefundRow = (p: Payment) =>
  p.status === "pending" || !!(p.refundableSubscriptionId || p.refundNote);

/** Every charge PayPal reports for this account, newest first. */
export default function PaymentHistoryCard({
  payments,
  paypalReachable,
}: {
  payments: Payment[];
  paypalReachable: boolean;
}) {
  return (
    <div className="mt-8 border-t border-hairline pt-6">
      <PanelHeading
        id="payments-title"
        title="Payment history"
        subtitle="Every payment made for this account."
        className="mb-4"
      />

      {!paypalReachable && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-warning-bg p-3.5 text-sm text-warning-ink">
          <AlertCircle size={16} className="shrink-0" aria-hidden />
          We couldn&apos;t reach PayPal just now, so some details may be
          missing. Refresh in a minute.
        </p>
      )}

      {payments.length === 0 ? (
        paypalReachable && (
          <p className="rounded-2xl bg-subtle-bg p-5 text-sm text-secondary">
            No payments yet. Your first one shows up here once PayPal processes
            it.
          </p>
        )
      ) : (
        <table className="w-full border-collapse text-sm [&_tr:last-child>td]:border-0">
          <thead>
            <tr>
              <th scope="col" className={th}>
                Date
              </th>
              <th scope="col" className={th}>
                Description
              </th>
              <th scope="col" className={cn(th, "max-sm:hidden")}>
                Method
              </th>
              <th scope="col" className={th}>
                Amount
              </th>
              <th scope="col" className={cn(th, "text-right")}>
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <Fragment key={p.id}>
                <tr
                  className={cn(
                    // The line goes under its refund row instead.
                    hasRefundRow(p) && "[&>td]:border-0 [&>td]:pb-1",
                  )}
                >
                  <td
                    className={cn(
                      td,
                      "whitespace-nowrap pr-3 font-semibold text-ink",
                    )}
                  >
                    {formatDate(p.date)}
                  </td>
                  <td className={cn(td, "pr-3 text-secondary")}>
                    {p.description}
                  </td>
                  <td className={cn(td, "pr-3 text-secondary max-sm:hidden")}>
                    PayPal
                  </td>
                  <td
                    className={cn(
                      td,
                      "pr-3 font-semibold tabular-nums text-ink",
                    )}
                  >
                    {money(p.amount, p.currency)}
                  </td>
                  <td className={cn(td, "text-right")}>
                    <StatusChip status={p.status} className="text-xs" />
                  </td>
                </tr>
                {hasRefundRow(p) && (
                  <tr>
                    <td
                      colSpan={5}
                      className={cn(td, "pb-3 pt-0 text-[13px] text-secondary")}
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
      )}
    </div>
  );
}
