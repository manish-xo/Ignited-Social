/** The parts of PayPal's billing_info that say how payments are going. */
export interface PayPalBillingInfo {
  next_billing_time?: string;
  last_payment?: { time?: string };
  failed_payments_count?: number;
  outstanding_balance?: { value: string; currency_code: string };
  last_failed_payment?: { time?: string; next_payment_retry_time?: string };
}

export interface PaymentProblem {
  /** What can be charged now. 0 while PayPal is still retrying by itself. */
  owed: number;
  currency: string;
  /** When PayPal tries again, if it will. */
  retryAt: string | null;
}

/**
 * The failed payment that hasn't been made up for, or null. PayPal keeps a
 * subscription ACTIVE while it retries (5 and 10 days later) and only counts
 * the failure after the last try, so the status and count alone aren't enough:
 * a failed attempt newer than the last good payment means it's failing now.
 */
export function paymentProblem(
  info: PayPalBillingInfo | undefined,
): PaymentProblem | null {
  const owed = Number(info?.outstanding_balance?.value ?? 0);
  const failedAt = info?.last_failed_payment?.time;
  const paidAt = info?.last_payment?.time;
  const failing =
    owed > 0 ||
    (info?.failed_payments_count ?? 0) > 0 ||
    (!!failedAt && (!paidAt || Date.parse(failedAt) > Date.parse(paidAt)));
  if (!failing) return null;
  return {
    owed,
    currency: info?.outstanding_balance?.currency_code ?? "USD",
    retryAt: info?.last_failed_payment?.next_payment_retry_time ?? null,
  };
}
