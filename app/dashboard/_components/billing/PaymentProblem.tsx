"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { formatDate, formatMoney } from "../../lib/format";
import type { SubscriptionLine } from "../../lib/types";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:opacity-60";

/**
 * Says a payment failed, what happens next and how to fix it. Paying from here
 * is only offered once PayPal has stopped trying by itself.
 */
export default function PaymentProblem({
  subscription: s,
  paypalManageUrl,
  asOf,
}: {
  subscription: SubscriptionLine;
  paypalManageUrl: string;
  asOf: number;
}) {
  const router = useRouter();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!s.problem) return null;

  const { owed, currency, retryAt, accessUntil } = s.problem;
  const paused = s.status === "SUSPENDED";
  const willRetry = !paused && retryAt && Date.parse(retryAt) > asOf;
  const canPay = owed > 0 || paused;
  const open = accessUntil && Date.parse(accessUntil) > asOf;

  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/pay-overdue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: s.id }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.message ?? "Something went wrong. Refresh and check.");
      }
      router.refresh();
    } catch {
      setError("No answer from our server. Refresh and check before retrying.");
    }
    setPaying(false);
  };

  return (
    <section
      role="alert"
      className="rounded-3xl border border-danger/25 bg-danger-bg p-5 text-sm text-danger-ink sm:p-6"
    >
      <h2 className="flex items-center gap-2.5 text-base font-bold">
        <AlertTriangle size={18} className="shrink-0" aria-hidden />
        {`Your payment for ${s.name} didn't go through`}
      </h2>
      <p className="mt-2 leading-relaxed">
        {paused
          ? "PayPal has paused this subscription. "
          : willRetry
            ? `PayPal will try again on ${formatDate(retryAt)}. `
            : ""}
        Check your card or bank in PayPal
        {canPay ? ", then pay here" : ""}.
        {accessUntil &&
          (open
            ? ` Your dashboard stays open until ${formatDate(accessUntil)}.`
            : " Your dashboard opens again as soon as it's paid.")}
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <a
          href={paypalManageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`${button} border border-danger/30 bg-white text-ink hover:bg-subtle-bg`}
        >
          Update payment method
        </a>
        {canPay && (
          <button
            type="button"
            onClick={pay}
            disabled={paying}
            className={`${button} bg-ink text-white hover:bg-action`}
          >
            {paying
              ? "Taking payment…"
              : owed > 0
                ? `Pay ${formatMoney(owed, currency)} now`
                : "Restart subscription"}
          </button>
        )}
      </div>
      {error && <p className="mt-3 font-semibold">{error}</p>}
    </section>
  );
}
