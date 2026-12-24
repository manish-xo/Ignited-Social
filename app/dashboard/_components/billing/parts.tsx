import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** "$97.00": Billing shows cents, like the PayPal charge. */
export const money = (amount: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);

/** A white Billing section with its title and an optional action on the right. */
export function BillingCard({
  id,
  title,
  subtitle,
  action,
  className,
  children,
}: {
  id: string;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("dash-card flex min-w-0 flex-col p-4 sm:p-5", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={id}
            className="text-xl font-bold leading-tight tracking-[-0.03em] text-ink"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-[13.5px] text-secondary">{subtitle}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** One "LABEL ........ value" line of a details list. */
export function DetailRow({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-10 items-center justify-between gap-4 border-b border-hairline py-2",
        className,
      )}
    >
      <dt className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.07em] text-secondary">
        {label}
      </dt>
      <dd className="min-w-0 truncate text-right text-sm font-medium text-ink">
        {children}
      </dd>
    </div>
  );
}

/** The small grey pill buttons in card headers ("Edit", "Manage in PayPal"). */
export const pillButton =
  "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-subtle-bg px-3.5 text-[13px] font-semibold text-ink outline-none transition-colors duration-150 hover:bg-border focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-50";

/** A tab panel's title, with an optional action on the right. */
export function PanelHeading({
  id,
  title,
  subtitle,
  action,
  className,
}: {
  id: string;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2
          id={id}
          className="text-xl font-bold leading-tight tracking-[-0.02em] text-ink"
        >
          {title}
        </h2>
        {subtitle && (
          <p className="mt-1 text-[13.5px] text-secondary">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}

/**
 * One line of a panel list: a label (with an optional note under it) on the
 * left, its value or action on the right. On phones a row with a button
 * stacks, the button full width.
 */
export function ListRow({
  label,
  note,
  children,
  stack = false,
  className,
}: {
  label: ReactNode;
  note?: ReactNode;
  children?: ReactNode;
  /** Stack on phones (rows whose right side is a button). */
  stack?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 border-b border-hairline py-4 last:border-0",
        stack && "max-sm:flex-col max-sm:items-stretch max-sm:gap-3",
        !stack && "max-sm:items-start",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink">{label}</p>
        {note && (
          <p className="mt-px text-[13px] text-muted [overflow-wrap:anywhere]">
            {note}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

/** Small buttons inside panels ("Change plan", "Manage in PayPal", "Edit"). */
export const smallButton =
  "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-subtle-bg px-3.5 text-[13.5px] font-semibold text-ink outline-none transition-colors duration-150 hover:bg-border focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 disabled:cursor-default disabled:opacity-50";

/** The outlined, low-key version (Cancel). */
export const quietButton =
  "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-transparent px-3.5 text-[13.5px] font-semibold text-secondary outline-none transition-colors duration-150 hover:border-border-strong hover:text-ink focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2";
