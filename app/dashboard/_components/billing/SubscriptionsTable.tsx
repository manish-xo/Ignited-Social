"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import InstagramAvatar from "@/components/custom/InstagramAvatar";
import { showErrorToast } from "@/components/custom/Toaster/ErrorToast";
import { cn } from "@/lib/utils";
import { switchAccount } from "../../(app)/account-actions";
import { formatDate, formatMoney } from "../../lib/format";
import { supportMailto } from "../../lib/support";
import type { AccountPlan, BillingPageData } from "../../lib/types";
import { TabLink } from "./BillingTabs";
import { useCancel } from "./CancelSubscriptions";
import {
  PanelHeading,
  StatusPill,
  gtd,
  gtdBare,
  gth,
  gtr,
  smallButton,
  table,
  tableWrap,
  tbody,
  thead,
} from "./parts";

const cancellable = (status: string | null) =>
  status === "ACTIVE" || status === "APPROVED" || status === "SUSPENDED";

function Status({ account }: { account: AccountPlan }) {
  if (account.needsSetup) return <StatusPill tone="wait">Setting up</StatusPill>;
  switch (account.status) {
    case "ACTIVE":
    case "APPROVED":
      return (
        <StatusPill tone="ok">
          {account.inTrial ? "Free trial" : "Active"}
        </StatusPill>
      );
    case "APPROVAL_PENDING":
      return <StatusPill tone="wait">Pending</StatusPill>;
    case "SUSPENDED":
      return <StatusPill tone="bad">Payment failed</StatusPill>;
    case "CANCELLED":
      return <StatusPill tone="off">Cancelled</StatusPill>;
    case "EXPIRED":
      return <StatusPill tone="off">Expired</StatusPill>;
    default:
      return <span className="text-muted">No plan</span>;
  }
}

function NextCharge({ account }: { account: AccountPlan }) {
  const date = formatDate(account.nextDate);
  if (account.status === "APPROVAL_PENDING") {
    return <b className="font-semibold text-ink">Due now</b>;
  }
  if (account.status === "SUSPENDED") {
    return (
      <span>
        <b className="font-semibold text-danger-ink">Overdue</b>
        {date && (
          <span className="block text-[12.5px] text-muted">
            Next try {date}
          </span>
        )}
      </span>
    );
  }
  if (account.status === "CANCELLED" || account.status === "EXPIRED") {
    return (
      <span className="text-muted">
        {date && account.status === "CANCELLED" ? `Access ends ${date}` : "—"}
      </span>
    );
  }
  if (!date) return <span className="text-muted">—</span>;
  return (
    <span>
      <b className="font-semibold text-ink">{date}</b>
      {account.inTrial && (
        <span className="block text-[12.5px] text-muted">First payment</span>
      )}
    </span>
  );
}

/**
 * The Subscription tab: every Instagram account on the login and its plan.
 * Selecting a row shows that account's billing; Cancel opens the cancel
 * picker for it (switching to it first).
 */
export default function SubscriptionsTable({
  data,
  demoSwitch,
}: {
  data: BillingPageData;
  /** Preview only: switches accounts locally instead of on the server. */
  demoSwitch?: (id: string) => void;
}) {
  const router = useRouter();
  const openCancel = useCancel();
  const [switchingTo, setSwitchingTo] = useState<string | null>(null);
  // Cancel pressed on another account: opens once Billing shows that account.
  const cancelFor = useRef<string | null>(null);
  const [, startTransition] = useTransition();
  const main = data.subscriptions.find((s) => s.kind === "plan");
  const current = data.accounts.find((a) => a.current);
  const several = data.accounts.length > 1;

  useEffect(() => {
    if (!cancelFor.current || current?.id !== cancelFor.current) return;
    cancelFor.current = null;
    if (main && cancellable(main.status)) openCancel?.([main.id]);
  }, [current?.id, main, openCancel]);

  const show = (account: AccountPlan, thenCancel = false) => {
    if (account.current || switchingTo) return;
    if (thenCancel) cancelFor.current = account.id;
    if (demoSwitch) {
      demoSwitch(account.id);
      return;
    }
    setSwitchingTo(account.id);
    startTransition(async () => {
      const result = await switchAccount(account.id);
      setSwitchingTo(null);
      if (!result.ok) {
        cancelFor.current = null;
        showErrorToast({
          title: "Couldn't switch account",
          description: result.message,
        });
        return;
      }
      if (account.needsSetup) {
        cancelFor.current = null;
        router.push("/onboarding");
      }
    });
  };

  return (
    <>
      <PanelHeading
        id="subscription-title"
        title={several ? "Subscriptions" : "Subscription"}
        subtitle={
          several
            ? "Each Instagram account has its own plan. Select a row to manage it."
            : "Your Instagram account's plan."
        }
        action={
          data.canChangePlan && (
            <TabLink to="plans" className={smallButton}>
              Change plan
            </TabLink>
          )
        }
        className="mb-4"
      />

      <div className={tableWrap}>
        <table className={table}>
          <thead className={thead}>
            <tr>
              <th scope="col" className={cn(gth, "px-6 py-3.5")}>
                Account
              </th>
              <th scope="col" className={cn(gth, "px-6 py-3.5")}>
                Plan
              </th>
              <th scope="col" className={cn(gth, "px-6 py-3.5")}>
                Status
              </th>
              <th scope="col" className={cn(gth, "px-6 py-3.5 text-right")}>
                Price
              </th>
              <th scope="col" className={cn(gth, "px-6 py-3.5")}>
                Next charge
              </th>
              <th scope="col" className={cn(gth, "px-6 py-3.5")}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className={tbody}>
            {data.accounts.map((account) => {
              const handle = `@${account.username || "account"}`;
              const switching = switchingTo === account.id;
              const cell = cn(gtd, "sm:px-6 sm:py-5");
              return (
                <tr
                  key={account.id}
                  aria-current={account.current || undefined}
                  onClick={() => show(account)}
                  className={cn(
                    gtr,
                    "relative",
                    account.current
                      ? "max-sm:bg-action-tint-bg/40 sm:[&>td]:bg-action-tint-bg/40"
                      : "cursor-pointer",
                  )}
                >
                  <td data-label="Account" className={cell}>
                    <span className="inline-flex min-w-0 items-center gap-2.5">
                      <InstagramAvatar
                        src={account.profilePicUrl}
                        username={account.username || "?"}
                        size={28}
                      />
                      {account.current ? (
                        <span className="min-w-0 truncate font-semibold text-ink">
                          {handle}
                          {several && <span className="sr-only"> (showing)</span>}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            show(account);
                          }}
                          aria-label={`Show billing for ${handle}`}
                          className="min-w-0 cursor-pointer truncate rounded font-semibold text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-action"
                        >
                          {handle}
                        </button>
                      )}
                      {switching && (
                        <Loader2
                          size={14}
                          className="shrink-0 animate-spin text-muted"
                          aria-label="Switching"
                        />
                      )}
                    </span>
                  </td>
                  <td data-label="Plan" className={cell}>
                    <span>
                      {account.planName ?? <span className="text-muted">—</span>}
                      {account.extras.length > 0 && (
                        <span className="block max-w-50 whitespace-normal text-[12.5px] leading-snug text-muted max-sm:max-w-none">
                          + {account.extras.join(", ")}
                        </span>
                      )}
                    </span>
                  </td>
                  <td data-label="Status" className={cell}>
                    <Status account={account} />
                  </td>
                  <td
                    data-label="Price"
                    className={cn(cell, "text-right tabular-nums")}
                  >
                    {account.monthlyPrice != null ? (
                      <span>
                        <b className="font-semibold text-ink">
                          {formatMoney(account.monthlyPrice, account.currency)}
                        </b>
                        <small className="ml-0.5 text-[12.5px] font-medium text-muted">
                          /mo
                        </small>
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td data-label="Next charge" className={cell}>
                    <NextCharge account={account} />
                  </td>
                  <td
                    className={cn(
                      cell,
                      gtdBare,
                      "text-right max-sm:block max-sm:pt-2.5 sm:w-px",
                    )}
                  >
                    <Action
                      account={account}
                      canRestart={data.canRestart}
                      onCancel={() =>
                        account.current && main
                          ? openCancel?.([main.id])
                          : show(account, true)
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className={cn(tableWrap, "mt-3.5")}>
        <div className="flex items-center justify-between gap-3 px-[18px] py-3.5 max-sm:flex-col max-sm:items-stretch max-sm:p-3.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Payment method</p>
            <p className="mt-1 flex min-w-0 items-center gap-2 text-[13px] text-muted">
              <span
                aria-hidden
                className="grid size-6 shrink-0 place-items-center rounded-md bg-action-tint-bg text-xs font-bold text-action-hover"
              >
                P
              </span>
              <span className="min-w-0 truncate">
                PayPal{data.billing.email && ` · ${data.billing.email}`}
              </span>
            </p>
          </div>
          <a
            href={data.paypalManageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={smallButton}
          >
            Manage in PayPal
          </a>
        </div>
      </div>
    </>
  );
}

const cancelButton =
  "inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-[10px] border border-border bg-white px-3.5 text-[13.5px] font-semibold text-secondary outline-none transition-colors duration-150 hover:border-[#e8c4c0] hover:text-[#b42318] focus-visible:ring-2 focus-visible:ring-action focus-visible:ring-offset-2 sm:w-auto";

function Action({
  account,
  canRestart,
  onCancel,
}: {
  account: AccountPlan;
  canRestart: boolean;
  onCancel: () => void;
}) {
  const handle = `@${account.username || "account"}`;
  if (cancellable(account.status)) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onCancel();
        }}
        aria-label={`Cancel subscription for ${handle}`}
        className={cancelButton}
      >
        Cancel
      </button>
    );
  }
  if (!account.current) return null;
  if (account.status === "CANCELLED" || account.status === "EXPIRED") {
    return canRestart ? (
      <Link
        href="/price"
        onClick={(e) => e.stopPropagation()}
        className={cn(smallButton, "w-full sm:w-auto")}
      >
        Restart plan
      </Link>
    ) : (
      <a
        href={supportMailto(
          "Restart my plan",
          `I'd like to restart the plan for ${handle}.\n`,
        )}
        onClick={(e) => e.stopPropagation()}
        className={cn(smallButton, "w-full sm:w-auto")}
      >
        Contact us
      </a>
    );
  }
  return null;
}
