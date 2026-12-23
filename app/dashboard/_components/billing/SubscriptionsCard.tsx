import { cn } from "@/lib/utils";
import { formatDate, formatMoney } from "../../lib/format";
import type { SubscriptionLine } from "../../lib/types";
import { StatusChip } from "../ui";
import { CancelTrigger } from "./CancelSubscriptions";

const CANCELLABLE = new Set(["ACTIVE", "APPROVED", "SUSPENDED"]);

const KIND: Record<SubscriptionLine["kind"], string> = {
  plan: "Growth plan",
  upsell: "Content",
  addon: "Add-on",
};

/** One subscription as a soft grey tile, numbered in the corner. */
function SubscriptionTile({
  sub: s,
  number,
  asOf,
}: {
  sub: SubscriptionLine;
  number: number;
  asOf: number;
}) {
  const cancelled = s.status === "CANCELLED";
  const endsOn =
    cancelled && s.paidUntil && Date.parse(s.paidUntil) > asOf
      ? s.paidUntil
      : null;
  const when =
    s.nextBillingDate && s.status === "ACTIVE" && !s.problem
      ? `Renews ${formatDate(s.nextBillingDate)}`
      : endsOn
        ? `Ends ${formatDate(endsOn)}`
        : null;

  return (
    <li className="relative isolate flex min-h-[184px] min-w-0 flex-col overflow-hidden rounded-[18px] bg-subtle-bg p-5 sm:p-[22px]">
      {/* Pale shape in the corner, as on the growth stat tiles. */}
      <span
        aria-hidden
        className="absolute -right-10 -top-[50px] -z-10 size-[150px] rotate-[18deg] rounded-[42%_58%_38%_62%/55%_40%_60%_45%] bg-white/70"
      />

      <div className={cn("min-w-0", cancelled && "opacity-70")}>
        <p className="text-[13px] text-secondary">{KIND[s.kind]}</p>
        <h3 className="mt-0.5 truncate text-lg font-bold leading-tight tracking-[-0.028em] text-ink">
          {s.name}
        </h3>
        <p className="mt-2.5 text-[30px] font-bold leading-none tracking-[-0.04em] text-ink">
          {formatMoney(s.monthlyPrice)}
          <span className="ml-1 text-[13px] font-normal tracking-normal text-secondary">
            / month
          </span>
        </p>
        <div className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <StatusChip
            status={s.problem ? "PAYMENT_FAILED" : s.status}
            className="px-2.5 text-[12.5px]"
          />
          {when && <span className="text-[12.5px] text-secondary">{when}</span>}
        </div>
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        {CANCELLABLE.has(s.status) ? (
          <CancelTrigger
            ids={[s.id]}
            className="-mx-1 cursor-pointer rounded px-1 text-[13px] font-semibold text-ink outline-none transition-colors duration-150 hover:text-danger focus-visible:ring-2 focus-visible:ring-action"
          >
            Cancel {s.kind === "plan" ? "plan" : "this"}
          </CancelTrigger>
        ) : (
          <span />
        )}
        <p
          className={cn(
            "leading-none",
            cancelled ? "text-muted" : "text-secondary",
          )}
        >
          <span className="text-[13px]">no.</span>
          <span
            className={cn(
              "ml-0.5 text-[26px] font-bold tabular-nums tracking-[-0.03em]",
              cancelled ? "text-muted" : "text-ink",
            )}
          >
            {String(number).padStart(2, "0")}
          </span>
        </p>
      </div>
    </li>
  );
}

/** Every subscription, with what they add up to each month. */
export default function SubscriptionsCard({
  subscriptions,
  monthlyTotal,
  asOf,
}: {
  subscriptions: SubscriptionLine[];
  monthlyTotal: number;
  asOf: number;
}) {
  return (
    <section
      aria-labelledby="subscriptions-title"
      className="dash-card min-w-0 p-4 sm:p-[18px]"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-1 sm:px-2">
        <div className="min-w-0">
          <h2
            id="subscriptions-title"
            className="text-xl font-bold leading-tight tracking-[-0.028em] text-ink"
          >
            Subscriptions
          </h2>
          <p className="mt-0.5 text-[13.5px] text-secondary">
            Each one renews monthly through PayPal.
          </p>
        </div>
        {subscriptions.length > 0 && (
          <p className="text-right">
            <span className="block text-[12.5px] text-muted">
              Monthly total (active)
            </span>
            <span className="text-[22px] font-bold leading-tight tracking-[-0.03em] text-ink">
              {formatMoney(monthlyTotal)}
            </span>
          </p>
        )}
      </div>

      {subscriptions.length === 0 ? (
        <p className="mt-4 rounded-[18px] bg-subtle-bg p-5 text-sm text-secondary">
          We couldn&apos;t find a subscription on this account yet.
        </p>
      ) : (
        <ul className="mt-4 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {subscriptions.map((s, i) => (
            <SubscriptionTile key={s.id} sub={s} number={i + 1} asOf={asOf} />
          ))}
        </ul>
      )}
    </section>
  );
}
