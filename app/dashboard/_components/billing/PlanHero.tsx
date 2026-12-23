import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Repeat,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate, formatMoney } from "../../lib/format";
import { supportMailto } from "../../lib/support";
import type { BillingPageData, SubscriptionLine } from "../../lib/types";
import { StatusChip } from "../ui";
import PaidPeriod from "./PaidPeriod";
import { CancelTrigger } from "./CancelSubscriptions";

const button =
  "group inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2";
const primary = cn(button, "bg-action text-white hover:bg-action-hover");
const secondary = cn(
  button,
  "border border-border-strong bg-white text-ink hover:bg-subtle-bg",
);

/** One label-and-value pair in the row under the price. */
function Fact({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="text-[12.5px] text-action-active">{label}</dt>
      <dd className="text-[15.5px] font-semibold tracking-[-0.015em] text-action-shadow">
        {children}
      </dd>
    </div>
  );
}

/**
 * The plan card: a lavender panel with the plan, price and paid period, then
 * what the plan includes and what they can do about it.
 */
export default function PlanHero({
  plan,
  main,
  nextBillingDate,
  monthlyTotal,
  paypalManageUrl,
  asOf,
}: {
  plan: NonNullable<BillingPageData["plan"]>;
  main: SubscriptionLine | undefined;
  nextBillingDate: string | null;
  monthlyTotal: number;
  paypalManageUrl: string;
  asOf: number;
}) {
  const cancelled = main?.status === "CANCELLED";
  const stillRunning = !!main?.paidUntil && Date.parse(main.paidUntil) > asOf;

  return (
    <section
      aria-labelledby="plan-name"
      className="dash-card min-w-0 p-3 sm:p-[18px]"
    >
      <div className="relative isolate overflow-hidden rounded-[18px] bg-linear-150 from-action-tint to-action-tint-bg px-5 pb-5 pt-5 sm:px-7 sm:pb-6 sm:pt-6">
        {/* Pale shapes in the corner, as on the growth stat tiles. */}
        <span
          aria-hidden
          className="absolute -top-[110px] -right-[70px] -z-10 size-[260px] rotate-[18deg] rounded-[42%_58%_38%_62%/55%_40%_60%_45%] bg-white/50"
        />
        <span
          aria-hidden
          className="absolute -top-[70px] right-[190px] -z-10 size-[120px] rounded-full bg-white/35 max-sm:hidden"
        />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-action-active">
              Your plan
            </p>
            <h2
              id="plan-name"
              className="mt-1.5 text-4xl font-bold leading-none tracking-[-0.045em] text-action-shadow sm:text-[44px]"
            >
              {plan.name}
            </h2>
          </div>
          {main && (
            <StatusChip
              status={main.problem ? "PAYMENT_FAILED" : main.status}
              className={cn(
                "px-3 text-[12.5px]",
                main.status === "ACTIVE" && "bg-white",
              )}
            />
          )}
        </div>

        {cancelled && (
          <div className="mt-5 flex items-start gap-3 rounded-2xl bg-warning-bg p-4 text-sm text-warning-ink">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">
                Your plan is cancelled. You won&apos;t be charged again.
              </span>{" "}
              {stillRunning
                ? `Your Brand Manager keeps working on your account until ${formatDate(main?.paidUntil)}.`
                : main?.lastPayment === "pending"
                  ? "Your payment is still under review, so your access has ended. If it goes through, our team will review it for a refund."
                  : "Your access has ended, so only Billing is open. Restart any time to pick up where you left off."}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-end gap-x-10 gap-y-4">
          <p className="text-4xl font-bold leading-none tracking-[-0.04em] text-action-shadow">
            {formatMoney(plan.price)}
            <span className="ml-1 text-sm font-normal tracking-normal text-action-active">
              / month
            </span>
          </p>
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
            <Fact
              label={
                cancelled
                  ? "Access until"
                  : main?.problem
                    ? "Next try"
                    : "Next payment"
              }
            >
              {formatDate(cancelled ? main?.paidUntil : nextBillingDate) ?? "—"}
            </Fact>
            <Fact label="All subscriptions">
              {`${formatMoney(monthlyTotal)} / mo`}
            </Fact>
            {main?.startedAt && (
              <Fact label="Member since">
                {formatDate(main.startedAt) ?? "—"}
              </Fact>
            )}
          </dl>
        </div>

        {main?.periodStart &&
          main.paidUntil &&
          !main.problem &&
          (cancelled ? stillRunning : true) && (
            <PaidPeriod
              variant="hero"
              start={main.periodStart}
              end={main.paidUntil}
              cancelled={cancelled}
              inTrial={main.inTrial}
              lastPayment={main.lastPayment}
              nextCharge={monthlyTotal}
              now={asOf}
              className="mt-6"
            />
          )}
      </div>

      <div className="px-1 pt-5 sm:px-2">
        <h3 className="text-sm font-semibold tracking-[-0.028em] text-ink">
          What&apos;s included
        </h3>
        <ul className="mt-3 grid gap-x-7 gap-y-3 sm:grid-cols-2">
          {plan.features.map((f) => (
            <li
              key={f}
              className="flex items-center gap-2.5 text-[14.5px] leading-snug text-ink"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-success-bg text-success">
                <Check size={14} strokeWidth={2} aria-hidden />
              </span>
              {f}
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-hairline pt-4">
          {cancelled && (
            <Link href="/price" className={primary}>
              <RotateCcw size={15} aria-hidden />
              Restart plan
            </Link>
          )}
          <a
            href={paypalManageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cancelled ? secondary : primary}
          >
            Manage in PayPal
            <ArrowUpRight
              size={15}
              aria-hidden
              className="transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </a>
          {!cancelled && (
            <>
              <a
                href={supportMailto(
                  "Change my plan",
                  `I'm on the ${plan.name} plan and would like to switch to:\n`,
                )}
                className={secondary}
              >
                <Repeat size={15} aria-hidden />
                Change plan
              </a>
              <CancelTrigger className="inline-flex min-h-11 cursor-pointer items-center px-3 text-sm font-semibold text-secondary outline-none transition-colors duration-150 hover:text-danger focus-visible:ring-2 focus-visible:ring-action sm:ml-auto">
                Cancel subscriptions
              </CancelTrigger>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
