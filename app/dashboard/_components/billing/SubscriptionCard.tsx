import { ArrowUpRight } from "lucide-react";
import { formatDate } from "../../lib/format";
import type { BillingPageData, SubscriptionLine } from "../../lib/types";
import { StatusChip } from "../ui";
import { CancelTrigger } from "./CancelSubscriptions";
import { BillingCard, DetailRow, money, pillButton } from "./parts";

const DAY = 86_400_000;

const cancellable = (s: SubscriptionLine) =>
  s.status === "ACTIVE" || s.status === "APPROVED" || s.status === "SUSPENDED";

/** How far through the paid (or trial) period today is. */
function PeriodBar({ main, now }: { main: SubscriptionLine; now: number }) {
  if (!main.periodStart || !main.paidUntil) return null;
  const from = Date.parse(main.periodStart);
  const to = Date.parse(main.paidUntil);
  const done = Math.min(1, Math.max(0, (now - from) / Math.max(1, to - from)));
  const daysLeft = Math.max(0, Math.ceil((to - now) / DAY));
  const left = `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`;
  return (
    <div
      role="progressbar"
      aria-label={main.inTrial ? "Free trial used" : "Paid period used"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(done * 100)}
      aria-valuetext={left}
      title={left}
      className="mt-1 h-1.5 overflow-hidden rounded-full bg-action-tint"
    >
      <div
        className="h-full rounded-full bg-action"
        style={{ width: `${done * 100}%` }}
      />
    </div>
  );
}

/** The account's plan subscription: what it is, its status and next charge. */
export default function SubscriptionCard({
  data,
  main,
  username,
}: {
  data: BillingPageData;
  main: SubscriptionLine | undefined;
  username: string | null;
}) {
  const extras = data.subscriptions.filter(
    (s) => s.kind !== "plan" && cancellable(s),
  );
  const ended = main && !cancellable(main);
  const cancelled = main?.status === "CANCELLED";

  return (
    <BillingCard
      id="subscription-title"
      title="Subscription"
      action={
        <a
          href={data.paypalManageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={pillButton}
        >
          Manage in PayPal
          <ArrowUpRight size={14} aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      }
    >
      {!main ? (
        <p className="mt-5 rounded-2xl bg-subtle-bg p-5 text-sm text-secondary">
          There&apos;s no subscription on this account yet.
        </p>
      ) : (
        <>
          <dl className="mt-2">
            {username && (
              <DetailRow label="Account">
                @{username.replace(/^@/, "")}
              </DetailRow>
            )}
            <DetailRow label="Plan">{data.plan?.name ?? main.name}</DetailRow>
            <DetailRow label="Status">
              <StatusChip status={main.status} className="text-[12px]" />
            </DetailRow>
            <DetailRow label="Price">
              {money(main.monthlyPrice)}
              <span className="text-secondary"> / month</span>
            </DetailRow>
            <DetailRow label="Billing cycle">Monthly</DetailRow>
            <DetailRow label="Member since">
              {formatDate(main.startedAt)}
            </DetailRow>
            <div className="border-b border-hairline pb-3">
              <DetailRow
                label={
                  ended
                    ? "Access ends"
                    : main.inTrial
                      ? "First payment"
                      : "Next payment"
                }
                className="border-0"
              >
                {formatDate(main.paidUntil) ?? "—"}
              </DetailRow>
              {!ended && <PeriodBar main={main} now={data.asOf} />}
            </div>
          </dl>

          {extras.length > 0 && (
            <div className="mt-3">
              <h3 className="text-[13px] font-semibold text-ink">
                Also on this account
              </h3>
              <ul className="mt-2 grid gap-2">
                {extras.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-subtle-bg px-3.5 py-2.5 text-sm"
                  >
                    <span className="min-w-0 truncate font-medium">
                      {s.name}
                    </span>
                    <span className="shrink-0 tabular-nums text-secondary">
                      {money(s.monthlyPrice)} / mo
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-auto pt-3 text-center">
            {cancelled ? (
              <p className="text-[13px] text-secondary">
                Cancelled. No more charges; access runs until{" "}
                {formatDate(main.paidUntil)}.
              </p>
            ) : (
              !ended && (
                <CancelTrigger
                  ids={[main.id]}
                  className="cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-semibold text-secondary outline-none transition-colors duration-150 hover:bg-subtle-bg hover:text-ink focus-visible:ring-2 focus-visible:ring-action"
                >
                  Cancel subscription
                </CancelTrigger>
              )
            )}
          </div>
        </>
      )}
    </BillingCard>
  );
}
