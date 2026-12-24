"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { BothPlan } from "@/lib/plans";
import { showSuccessToast } from "@/components/custom/Toaster/SuccessToast";
import { cn } from "@/lib/utils";
import { formatDate, formatMoney } from "../../lib/format";
import { PanelHeading } from "./parts";

type Slug = "grow" | "scale";
const SLUGS: Slug[] = ["grow", "scale"];

const button =
  "flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-semibold outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2";

/**
 * Grow and Scale as two cards, the current one outlined. Switching sends
 * the customer to PayPal to approve the new price, which PayPal charges
 * from the next billing date.
 */
export default function PlansCard({
  current,
  canChange,
  nextBillingDate,
  demo = false,
}: {
  current: Slug;
  canChange: boolean;
  nextBillingDate: string | null;
  /** Preview page: the switch button doesn't contact PayPal. */
  demo?: boolean;
}) {
  const other: Slug = current === "grow" ? "scale" : "grow";
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const starts = formatDate(nextBillingDate);

  const switchPlan = async () => {
    setError(null);
    if (demo) {
      showSuccessToast({
        title: "Preview only",
        description: "On the real page this opens PayPal.",
      });
      return;
    }
    setOpening(true);
    try {
      const res = await fetch("/api/billing/change-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: other }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.approveUrl) {
        throw new Error(body.message ?? "We couldn't start the plan change.");
      }
      // PayPal asks them to approve the new price, then sends them back.
      window.location.assign(body.approveUrl);
    } catch (err) {
      setOpening(false);
      setError(err instanceof Error ? err.message : "Please try again.");
    }
  };

  return (
    <>
      <PanelHeading
        id="plans-title"
        title="Plans"
        subtitle="A plan change starts on your next billing date."
        className="mb-5"
      />

      <div className="grid gap-3.5 md:grid-cols-2">
        {SLUGS.map((slug) => {
          const plan = BothPlan[slug];
          const isCurrent = slug === current;
          const upgrade = slug === "scale";
          // The first feature reads as the plan's one-line summary.
          const [summary, ...features] = plan.features;
          return (
            <section
              key={slug}
              aria-label={`${plan.name} plan`}
              className={cn(
                "flex flex-col rounded-[18px] p-[22px] transition-shadow duration-150",
                isCurrent
                  ? "border-[1.5px] border-dashed border-action-on-dark-border bg-action-tint-bg"
                  : "border border-border hover:shadow-[0_8px_24px_-14px_rgba(34,31,27,0.3)]",
              )}
            >
              <div className="flex min-h-6 items-center gap-2">
                <h3 className="text-[17px] font-bold text-ink">{plan.name}</h3>
                {isCurrent && (
                  <span className="rounded-md bg-action-on-dark px-2.5 py-0.5 text-xs font-semibold text-action-shadow">
                    Current
                  </span>
                )}
              </div>
              <p className="mb-0.5 mt-2.5">
                <span className="text-[32px] font-bold tracking-[-0.04em] text-ink">
                  {formatMoney(plan.price)}
                </span>
                <span className="ml-1 text-secondary">/ month</span>
              </p>
              <p className="mb-3.5 text-[13.5px] text-secondary">
                {summary.text}
              </p>
              <ul className="mb-5 flex flex-1 flex-col gap-2.5 text-sm text-ink">
                {features.map((f) => (
                  <li key={f.text} className="flex items-start gap-2.5">
                    <Check
                      size={16}
                      strokeWidth={2.4}
                      aria-hidden
                      className="mt-0.5 shrink-0 text-action"
                    />
                    <span>{f.text}</span>
                  </li>
                ))}
              </ul>

              {isCurrent ? (
                <button
                  type="button"
                  disabled
                  className={cn(
                    button,
                    "cursor-default border-border bg-transparent text-muted",
                  )}
                >
                  Current plan
                </button>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={switchPlan}
                    disabled={!canChange || opening}
                    className={cn(
                      button,
                      "disabled:cursor-default disabled:opacity-50",
                      upgrade
                        ? "border-action bg-action text-white hover:bg-action-hover disabled:hover:bg-action"
                        : "border-border bg-white text-ink hover:bg-subtle-bg disabled:hover:bg-white",
                    )}
                  >
                    {opening && (
                      <Loader2 size={15} className="animate-spin" aria-hidden />
                    )}
                    {opening
                      ? "Opening PayPal…"
                      : `${upgrade ? "Upgrade" : "Downgrade"} to ${plan.name}`}
                  </button>
                  <p className="mt-2 text-center text-xs text-secondary">
                    {canChange
                      ? `You'll approve it on PayPal. ${plan.name} pricing starts ${starts ? `on ${starts}` : "on your next billing date"}.`
                      : "You can switch while your plan is active."}
                  </p>
                  {error && (
                    <p
                      role="alert"
                      className="mt-2 text-center text-xs text-danger-ink"
                    >
                      {error}
                    </p>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
