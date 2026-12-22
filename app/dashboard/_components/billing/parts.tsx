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
