"use client";

import { useState } from "react";
import { Check, Loader2, Minus } from "lucide-react";
import { BothPlan, PLAN_COMPARISON } from "@/lib/plans";
import { showSuccessToast } from "@/components/custom/Toaster/SuccessToast";
import { cn } from "@/lib/utils";
import { formatDate } from "../../lib/format";
import { BillingCard } from "./parts";

type Slug = "grow" | "scale";
const SLUGS: Slug[] = ["grow", "scale"];

function Value({ value }: { value: string | true | null }) {
  if (value === true) {
    return (
      <span className="grid size-6 place-items-center rounded-full bg-success-bg text-success-ink">
        <Check size={14} strokeWidth={2.4} aria-label="Included" />
      </span>
    );
  }
  if (value === null) {
    return <Minus size={16} className="text-muted" aria-label="Not included" />;
  }
  return <>{value}</>;
}

function CurrentBadge() {
  return (
    <span className="rounded-md bg-action-tint px-2 py-0.5 text-xs font-semibold text-action-active">
      Current
    </span>
  );
}

/**
 * Grow and Scale side by side, with a switch to the other one. Switching
 * sends the customer to PayPal to approve the new price, which PayPal
 * charges from the next billing date.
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

  const switchButton = (
    <div>
      <button
        type="button"
        onClick={switchPlan}
        disabled={!canChange || opening}
        className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-white text-sm font-semibold text-ink outline-none transition-colors duration-150 hover:border-ink focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-50 disabled:hover:border-border-strong"
      >
        {opening && <Loader2 size={15} className="animate-spin" aria-hidden />}
        {opening ? "Opening PayPal…" : `Switch to ${BothPlan[other].name}`}
      </button>
      <p className="mt-2 text-center text-xs text-secondary">
        {canChange
          ? `You'll approve it on PayPal. ${BothPlan[other].name} pricing starts ${starts ? `on ${starts}` : "on your next billing date"}.`
          : "You can switch while your plan is active."}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-center text-xs text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );

  const rows = PLAN_COMPARISON.length;

  return (
    <BillingCard
      id="plans-title"
      title="Plans"
      subtitle="A plan change starts on your next billing date."
    >
      {/* Tablet and up: one table, the current plan's column highlighted. */}
      <div
        role="table"
        aria-labelledby="plans-title"
        className="relative mt-4 hidden grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] md:grid"
        style={{ gridTemplateRows: `repeat(${rows + 2}, auto)` }}
      >
        {/* The highlight behind the current column. */}
        <div
          aria-hidden
          className="rounded-2xl border border-dashed border-action/45 bg-action-tint-bg"
          style={{
            gridColumn: current === "grow" ? 2 : 3,
            gridRow: `1 / ${rows + 3}`,
          }}
        />

        <div role="row" className="contents">
          <span
            role="columnheader"
            className="sr-only"
            style={{ gridRow: 1, gridColumn: 1 }}
          >
            Feature
          </span>
          {SLUGS.map((slug, i) => (
            <div
              key={slug}
              role="columnheader"
              className="relative px-4 pb-3 pt-3"
              style={{ gridRow: 1, gridColumn: i + 2 }}
            >
              <p className="flex items-center gap-2 text-[15px] font-bold">
                {BothPlan[slug].name}
                {slug === current && <CurrentBadge />}
              </p>
              <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.04em]">
                ${BothPlan[slug].price}
                <span className="text-sm font-normal tracking-normal text-secondary">
                  /mo
                </span>
              </p>
            </div>
          ))}
        </div>

        {PLAN_COMPARISON.map((row, r) => (
          <div key={row.label} role="row" className="contents">
            <div
              role="rowheader"
              className="flex items-center border-t border-hairline py-2.5 pl-1 pr-4 text-sm text-secondary"
              style={{ gridRow: r + 2, gridColumn: 1 }}
            >
              {row.label}
            </div>
            {SLUGS.map((slug, i) => (
              <div
                key={slug}
                role="cell"
                className="relative flex items-center border-t border-hairline px-4 py-2.5 text-sm font-medium text-ink"
                style={{ gridRow: r + 2, gridColumn: i + 2 }}
              >
                <Value value={row[slug]} />
              </div>
            ))}
          </div>
        ))}

        <div role="row" className="contents">
          <div
            role="cell"
            className="relative border-t border-hairline px-4 pb-3 pt-3"
            style={{ gridRow: rows + 2, gridColumn: other === "grow" ? 2 : 3 }}
          >
            {switchButton}
          </div>
          {[1, current === "grow" ? 2 : 3].map((col) => (
            <div
              key={col}
              aria-hidden
              className="relative border-t border-hairline"
              style={{ gridRow: rows + 2, gridColumn: col }}
            />
          ))}
        </div>
      </div>

      {/* Phones: one card per plan. */}
      <div className="mt-4 grid gap-3 md:hidden">
        {SLUGS.map((slug) => (
          <section
            key={slug}
            aria-label={`${BothPlan[slug].name} plan`}
            className={cn(
              "rounded-2xl border p-4",
              slug === current
                ? "border-dashed border-action/45 bg-action-tint-bg"
                : "border-border",
            )}
          >
            <div className="flex items-baseline justify-between gap-3">
              <p className="flex items-center gap-2 text-[15px] font-bold">
                {BothPlan[slug].name}
                {slug === current && <CurrentBadge />}
              </p>
              <p className="text-xl font-bold tracking-[-0.03em]">
                ${BothPlan[slug].price}
                <span className="text-xs font-normal text-secondary">/mo</span>
              </p>
            </div>
            <dl className="mt-3">
              {PLAN_COMPARISON.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-4 border-t border-hairline/80 py-2.5 text-[13px]"
                >
                  <dt className="text-secondary">{row.label}</dt>
                  <dd className="text-right font-medium">
                    <Value value={row[slug]} />
                  </dd>
                </div>
              ))}
            </dl>
            {slug === other && <div className="mt-3">{switchButton}</div>}
          </section>
        ))}
      </div>
    </BillingCard>
  );
}
