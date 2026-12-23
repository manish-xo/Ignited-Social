import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatDate } from "../../lib/format";
import { supportMailto } from "../../lib/support";
import type { BillingPageData, SubscriptionLine } from "../../lib/types";
import { StatusChip } from "../ui";
import { CancelTrigger } from "./CancelSubscriptions";
import PaidPeriod from "./PaidPeriod";
import { BillingCard, DetailRow, money, pillButton } from "./parts";

const cancellable = (s: SubscriptionLine) =>
  s.status === "ACTIVE" || s.status === "APPROVED" || s.status === "SUSPENDED";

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
  const stillOpen =
    !!main?.paidUntil && Date.parse(main.paidUntil) > data.asOf;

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
              <StatusChip
                status={main.problem ? "PAYMENT_FAILED" : main.status}
                className="text-[12px]"
              />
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
                    ? stillOpen
                      ? "Access ends"
                      : "Access ended"
                    : main.problem
                      ? "Next try"
                      : main.inTrial
                        ? "First payment"
                        : "Next payment"
                }
                className="border-0"
              >
                {formatDate(
                  main.problem ? main.nextBillingDate : main.paidUntil,
                ) ?? "—"}
              </DetailRow>
              {main.periodStart &&
                main.paidUntil &&
                !main.problem &&
                (!ended || stillOpen) && (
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
              <>
                <p className="text-[13px] text-secondary">
                  Your plan is cancelled. You won&apos;t be charged again.{" "}
                  {stillOpen
                    ? `Your Brand Manager keeps working on your account until ${formatDate(main.paidUntil)}.`
                    : main.lastPayment === "pending"
                      ? "Your payment is still under review, so your access has ended. If it goes through, our team will review it for a refund."
                      : "Your access has ended, so only Billing is open."}
                </p>
                {data.canRestart ? (
                  <Link
                    href="/price"
                    className="mt-3 inline-flex h-10 items-center rounded-full bg-action px-5 text-sm font-semibold text-white outline-none transition-colors duration-150 hover:bg-action-hover focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2"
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
              </>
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
