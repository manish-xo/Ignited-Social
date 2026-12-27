import { Fragment } from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "../../lib/format";
import type { Payment } from "../../lib/types";
import { StatusChip } from "../ui";
import {
  PanelHeading,
  gtd,
  gth,
  gtr,
  money,
  table,
  tableWrap,
  tbody,
  thead,
} from "./parts";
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
        <div className={tableWrap}>
          <table className={cn(table, "min-w-180")}>
            <thead className={thead}>
              <tr>
                <th scope="col" className={gth}>
                  Date
                </th>
                <th scope="col" className={gth}>
                  Transaction ID
                </th>
                <th scope="col" className={gth}>
                  Description
                </th>
                <th scope="col" className={gth}>
                  Method
                </th>
                <th scope="col" className={cn(gth, "text-right")}>
                  Amount
                </th>
                <th scope="col" className={gth}>
                  Status
                </th>
              </tr>
            </thead>
            <tbody className={tbody}>
              {payments.map((p) => (
                <Fragment key={p.id}>
                  <tr
                    className={cn(
                      gtr,
                      // The line goes under its refund row instead.
                      hasRefundRow(p) &&
                        "[&>td]:border-b-0 sm:[&>td]:pb-1.5 max-sm:border-b-0 max-sm:pb-0",
                    )}
                  >
                    <td
                      data-label="Date"
                      className={cn(gtd, "font-semibold text-ink")}
                    >
                      {formatDate(p.date)}
                    </td>
                    <td
                      data-label="Transaction ID"
                      className={cn(
                        gtd,
                        "tracking-[0.02em] text-secondary tabular-nums max-sm:break-all",
                      )}
                    >
                      {p.id}
                    </td>
                    <td
                      data-label="Description"
                      className={cn(gtd, "text-secondary")}
                    >
                      {p.description}, monthly
                    </td>
                    <td data-label="Method" className={cn(gtd, "text-secondary")}>
                      PayPal
                    </td>
                    <td
                      data-label="Amount"
                      className={cn(
                        gtd,
                        "text-right font-semibold tabular-nums text-ink",
                      )}
                    >
                      {money(p.amount, p.currency)}
                    </td>
                    <td data-label="Status" className={gtd}>
                      <StatusChip status={p.status} className="text-xs" />
                    </td>
                  </tr>
                  {hasRefundRow(p) && (
                    <tr className={gtr}>
                      <td
                        colSpan={6}
                        className={cn(
                          gtd,
                          "whitespace-normal pt-0 text-[13px] text-secondary max-sm:block max-sm:pb-2 max-sm:text-left max-sm:before:content-none",
                        )}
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
    </div>
  );
}
