import type { GatewayPayment } from "./gateway";
import type { Subscription } from "./types";

/** The same day next month, or the month's last day if it's shorter. */
export function addMonth(iso: string): string {
  const date = new Date(iso);
  const day = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + 1);
  if (date.getUTCDate() !== day) date.setUTCDate(0);
  return date.toISOString();
}

/** The newest payment, whatever became of it. */
export const latestPayment = <P extends Pick<GatewayPayment, "paidAt">>(
  payments: P[],
): P | undefined =>
  payments.toSorted((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt))[0];

/**
 * Whether it was cancelled while the gateway was still reviewing the payment.
 * We don't have that money, so access ends with the cancellation instead of at
 * the end of the month; the two dates being the same is what marks it.
 */
export const cancelledInReview = ({
  status,
  cancelledAt,
  paidUntil,
}: Pick<Subscription, "status" | "cancelledAt" | "paidUntil">) =>
  status === "cancelled" &&
  !!cancelledAt &&
  !!paidUntil &&
  Date.parse(cancelledAt) === Date.parse(paidUntil);
