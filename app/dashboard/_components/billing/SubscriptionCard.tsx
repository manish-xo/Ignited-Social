import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowUpRight, TrendingUp } from "lucide-react";
import { formatDate, formatMoney } from "../../lib/format";
import { supportMailto } from "../../lib/support";
import type { BillingPageData, SubscriptionLine } from "../../lib/types";
import { StatusChip } from "../ui";
import { TabLink } from "./BillingTabs";
import { CancelTrigger } from "./CancelSubscriptions";
import PaidPeriod from "./PaidPeriod";
import { ListRow, money, quietButton, smallButton } from "./parts";

const DAY = 86_400_000;

const cancellable = (s: SubscriptionLine) =>
  s.status === "ACTIVE" || s.status === "APPROVED" || s.status === "SUSPENDED";

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** "Today", "In 1 day", "In 12 days". */
function countdown(iso: string, now: number) {
  const days = Math.max(0, Math.ceil((Date.parse(iso) - now) / DAY));
  if (days === 0) return "Today";
  return `In ${days} ${days === 1 ? "day" : "days"}`;
}

/**
 * The Subscription tab: the account's plan and status up top, then the
 * account, the next charge and the payment method, and cancelling last.
 */
export default function SubscriptionCard({
  data,
  main,
  username,
}: {
  data: BillingPageData;
  main: SubscriptionLine | undefined;
  username: string | null;
}) {
  if (!main) {
    return (
      <>
        <h2 id="subscription-title" className="sr-only">
          Subscription
        </h2>
        <p className="rounded-2xl bg-subtle-bg p-5 text-sm text-secondary">
          There&apos;s no subscription on this account yet.
        </p>
      </>
    );
  }

  const extras = data.subscriptions.filter(
    (s) => s.kind !== "plan" && cancellable(s),
  );
  const ended = !cancellable(main);
  const cancelled = main.status === "CANCELLED";
  // Cancelled or ended, but the paid (or trial) period hasn't run out yet.
  const stillOpen = !!main.paidUntil && Date.parse(main.paidUntil) > data.asOf;
  const until = formatDate(main.paidUntil);
  const nextTry = formatDate(main.nextBillingDate);

  const meta = `${formatMoney(main.monthlyPrice)} / month · ${
    main.problem
      ? nextTry
        ? `Payment failed, next try ${nextTry}`
        : "Payment failed"
      : ended
        ? until
          ? `${stillOpen ? "Access ends" : "Access ended"} ${until}`
          : "No more charges"
        : main.inTrial
          ? `Free trial, first payment ${until ?? "after the trial"}`
          : until
            ? `Renews ${until}`
            : "Monthly"
  }`;

  return (
    <>
      <div className="flex items-center gap-4 border-b border-hairline pb-[22px] max-sm:flex-wrap">
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-action-tint text-action-hover"
        >
          <TrendingUp size={20} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              id="subscription-title"
              className="text-[22px] font-bold leading-tight tracking-[-0.03em] text-ink"
            >
              {data.plan?.name ?? main.name}
            </h2>
            <StatusChip
              status={main.problem ? "PAYMENT_FAILED" : main.status}
              className="text-xs"
            />
          </div>
          <p className="mt-0.5 text-sm text-secondary">{meta}</p>
        </div>
        {data.plan && data.canChangePlan && (
          <TabLink to="plans" className={`${smallButton} max-sm:w-full`}>
            Change plan
          </TabLink>
        )}
      </div>

      <div>
        {username && (
          <ListRow label="Account" note="One plan per Instagram account">
            <span className="min-w-0 truncate text-right text-sm font-medium text-ink">
              @{username.replace(/^@/, "")}
            </span>
          </ListRow>
        )}

        {main.problem ? (
          // The payment failed; PayPal retries it on its own schedule.
          <ListRow
            label="Next try"
            note={
              main.nextBillingDate
                ? countdown(main.nextBillingDate, data.asOf)
                : "PayPal hasn't set a date yet"
            }
          >
            <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink">
              {main.nextBillingDate
                ? `${money(main.monthlyPrice)} on ${shortDate(main.nextBillingDate)}`
                : "—"}
            </span>
          </ListRow>
        ) : (
          main.paidUntil && (
            <div className="border-b border-hairline pb-4">
              <ListRow
                label={
                  ended
                    ? stillOpen
                      ? "Access ends"
                      : "Access ended"
                    : main.inTrial
                      ? "First payment"
                      : "Next payment"
                }
                note={
                  ended
                    ? "No more charges"
                    : countdown(main.paidUntil, data.asOf)
                }
                className={cn(
                  "border-0",
                  main.periodStart && (!ended || stillOpen) && "pb-3",
                )}
              >
                <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink">
                  {ended
                    ? until
                    : `${money(main.monthlyPrice)} on ${shortDate(main.paidUntil)}`}
                </span>
              </ListRow>
              {/* How much of the paid (or trial) period is used up. */}
              {main.periodStart && (!ended || stillOpen) && (
                <PaidPeriod
                  start={main.periodStart}
                  end={main.paidUntil}
                  cancelled={cancelled}
                  inTrial={main.inTrial}
                  lastPayment={main.lastPayment}
                  nextCharge={data.monthlyTotal}
                  now={data.asOf}
                />
              )}
            </div>
          )
        )}

        <ListRow
          label="Payment method"
          note={
            data.billing.email ? `PayPal · ${data.billing.email}` : "PayPal"
          }
          stack
        >
          <a
            href={data.paypalManageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={smallButton}
          >
            Manage in PayPal
            <ArrowUpRight size={14} aria-hidden />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </ListRow>

        {extras.length > 0 && (
          <ListRow label="Also on this account" stack>
            <ul className="grid gap-1 text-right text-sm max-sm:text-left">
              {extras.map((s) => (
                <li key={s.id}>
                  <span className="font-medium text-ink">{s.name}</span>
                  <span className="tabular-nums text-secondary">
                    {" "}
                    · {money(s.monthlyPrice)} / mo
                  </span>
                </li>
              ))}
            </ul>
          </ListRow>
        )}
      </div>

      {cancelled ? (
        <div className="mt-1.5 border-t border-hairline pt-4">
          <p className="text-[13px] text-secondary">
            Your plan is cancelled. You won&apos;t be charged again.{" "}
            {stillOpen
              ? `Your Brand Manager keeps working on your account until ${until}.`
              : main.lastPayment === "pending"
                ? "Your payment is still under review, so your access has ended. If it goes through, our team will review it for a refund."
                : "Your access has ended, so only Billing is open."}
          </p>
          {data.canRestart ? (
            <Link
              href="/price"
              className="mt-3 inline-flex h-10 items-center rounded-xl bg-action px-5 text-sm font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
            >
              Restart plan
            </Link>
          ) : (
            <a
              href={supportMailto(
                "Restart my plan",
                `I'd like to restart the plan for @${username?.replace(/^@/, "") ?? ""}.\n`,
              )}
              className="mt-2 inline-block rounded text-[13px] font-semibold text-action-hover underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-action"
            >
              Ask us to restart it
            </a>
          )}
        </div>
      ) : (
        !ended && (
          <div className="mt-1.5 border-t border-hairline">
            <ListRow
              label="Cancel subscription"
              note="Growth for this account stops when the current period ends."
              stack
              className="pb-0"
            >
              <CancelTrigger ids={[main.id]} className={quietButton}>
                Cancel
              </CancelTrigger>
            </ListRow>
          </div>
        )
      )}
    </>
  );
}
