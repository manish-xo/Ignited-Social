import type { Subscription } from "./types";

type Plan = Pick<Subscription, "status" | "paidUntil" | "lastPaymentAt">;

/**
 * How long a paying customer keeps access after a payment fails. PayPal tries
 * again 5 and 10 days later, so this lasts until the last of those.
 */
const GRACE_MS = 10 * 24 * 60 * 60 * 1000;

/**
 * When access ends if nothing more is paid (ISO), or null if that's not known.
 * No grace after a free trial: they've never paid, so it would be a longer
 * trial for anyone with an empty card.
 */
export function accessUntil(plan: Plan): string | null {
  if (!plan.paidUntil) return null;
  const grace =
    plan.status === "past_due" && plan.lastPaymentAt ? GRACE_MS : 0;
  return new Date(Date.parse(plan.paidUntil) + grace).toISOString();
}

/**
 * Whether a main plan still opens the dashboard. Cancelling doesn't end access
 * straight away: it lasts until the trial or paid period is over. A refund does
 * end it, by moving `paidUntil` to that moment.
 */
export function hasAccess(plan: Plan, now: Date): boolean {
  if (plan.status === "active") return true;
  if (plan.status === "pending") return false;
  const until = accessUntil(plan);
  if (until) return Date.parse(until) > now.getTime();
  // An unknown end date isn't "not paid": don't lock out someone who may have.
  return plan.status === "cancelled" || !!plan.lastPaymentAt;
}
