import { cn } from "@/lib/utils";
import { formatMoney } from "../../lib/format";
import type { SubscriptionLine } from "../../lib/types";

const DAY = 86_400_000;

const short = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** Whole days between the two dates shown, whatever the time of day. */
const daysBetween = (from: number, to: number) =>
  Math.max(0, Math.floor(to / DAY) - Math.floor(from / DAY));

/**
 * One line from the start of the paid period to the day it ends, with today
 * marked: what's already paid for, how long is left, and what happens at the
 * end (the next charge, or access ending with no more charges).
 *
 * `hero` is the larger version on the plan card's lavender panel.
 */
export default function PaidPeriod({
  start,
  end,
  cancelled,
  inTrial,
  lastPayment,
  nextCharge,
  now,
  variant = "default",
  className,
}: {
  start: string;
  end: string;
  cancelled: boolean;
  inTrial: boolean;
  /** What became of the payment for this period. */
  lastPayment?: SubscriptionLine["lastPayment"];
  /** Shown under the end date while active; leave out to hide the amount. */
  nextCharge?: number;
  /** "Today" in ms, from the page data. */
  now: number;
  variant?: "default" | "hero";
  className?: string;
}) {
  const from = Date.parse(start);
  const to = Date.parse(end);
  const span = Math.max(1, to - from);
  const done = Math.min(1, Math.max(0, (now - from) / span));
  const daysLeft = daysBetween(now, to);

  const unpaid = lastPayment === "pending" || lastPayment === "failed";
  const label = inTrial
    ? "Free trial"
    : unpaid
      ? "Current period"
      : "Paid period";
  const left =
    daysLeft === 0 && now < to
      ? "Last day"
      : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`;
  const startNote = inTrial
    ? "Trial started"
    : lastPayment === "pending"
      ? "Payment under review"
      : lastPayment === "failed"
        ? "Payment failed"
        : "Paid";
  const endNote = cancelled
    ? inTrial
      ? "Access ends, never charged"
      : "Access ends, no more charges"
    : nextCharge !== undefined
      ? `Next charge ${formatMoney(nextCharge)}`
      : "Next charge";

  if (variant === "hero") {
    return (
      <div className={cn("rounded-2xl bg-white/65 px-5 py-[18px]", className)}>
        <div className="flex items-baseline justify-between gap-3 text-[13px] text-secondary">
          <span>{label}</span>
          <b className="font-semibold tabular-nums text-ink">{left}</b>
        </div>
        <div
          role="progressbar"
          aria-label={`${label} used`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(done * 100)}
          aria-valuetext={left}
          className="relative mt-3 h-2 rounded-full bg-white"
        >
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-linear-90 from-action-on-dark to-action-large"
            style={{ width: `${done * 100}%` }}
          />
          <div
            aria-hidden
            className={cn(
              "absolute right-0 top-1/2 size-3.5 -translate-y-1/2 rounded-full border-2 bg-white",
              cancelled ? "border-action" : "border-action-on-dark-border",
            )}
          />
        </div>
        <div className="mt-3 flex justify-between gap-3 text-[13.5px]">
          <div>
            <p className="font-semibold tabular-nums text-ink">
              {short(start)}
            </p>
            <p className="text-[12.5px] text-muted">{startNote}</p>
          </div>
          <div className="text-right">
            <p
              className={cn(
                "font-semibold tabular-nums",
                cancelled ? "text-action" : "text-ink",
              )}
            >
              {short(end)}
            </p>
            <p className="text-[12.5px] text-muted">{endNote}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between text-[11px] text-muted">
        <span>{label}</span>
        <span className="tabular-nums">{left}</span>
      </div>

      <div className="relative mt-2.5 h-1.5 rounded-full bg-subtle-bg">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-ink/25"
          style={{ width: `${done * 100}%` }}
        />
        <div
          aria-hidden
          className="absolute top-1/2 h-3.5 w-0.5 -translate-y-1/2 rounded-full bg-ink"
          style={{ left: `calc(${done * 100}% - 1px)` }}
        />
        <div
          aria-hidden
          className={cn(
            "absolute right-0 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 bg-white",
            cancelled ? "border-action" : "border-ink/40",
          )}
        />
      </div>

      <div className="mt-2.5 flex justify-between text-[11px]">
        <div>
          <p className="font-mono tabular-nums text-secondary">
            {short(start)}
          </p>
          <p className="text-muted">{startNote.toLowerCase()}</p>
        </div>
        <div className="text-right">
          <p
            className={cn(
              "font-mono tabular-nums",
              cancelled ? "font-medium text-action" : "text-secondary",
            )}
          >
            {short(end)}
          </p>
          <p className="text-muted">
            {endNote.charAt(0).toLowerCase() + endNote.slice(1)}
          </p>
        </div>
      </div>
    </div>
  );
}
