import type { ReactNode } from "react";
import { UPSELL_AND_ADDONS_ENABLED } from "@/lib/flow/config";
import type { BillingPageData } from "../../lib/types";
import PaymentProblem from "./PaymentProblem";
import BillingDetailsCard from "./BillingDetailsCard";
import SubscriptionsTable from "./SubscriptionsTable";
import PlansCard from "./PlansCard";
import InvoicesCard from "./InvoicesCard";
import PaymentHistoryCard from "./PaymentHistoryCard";
import OffersCard from "./OffersCard";
import { CancelProvider } from "./CancelSubscriptions";
import BillingTabs, { type BillingTab } from "./BillingTabs";

/**
 * The Billing page layout. Used by the real dashboard page and by the
 * /prototype/billing-paper preview (with `onDemoCancel`, so nothing reaches
 * PayPal and nothing is saved).
 */
export default function BillingView({
  data,
  instagramUsername,
  header,
  onDemoCancel,
  onDemoSwitch,
}: {
  data: BillingPageData;
  instagramUsername: string | null;
  /** The page title row (title, account switcher, help). */
  header?: ReactNode;
  /** Preview only: handles cancels instead of PayPal (see CancelProvider). */
  onDemoCancel?: (ids: string[]) => void;
  /** Preview only: shows another account without the server. */
  onDemoSwitch?: (id: string) => void;
}) {
  const demo = !!onDemoCancel;
  const main = data.subscriptions.find((s) => s.kind === "plan");

  const tabs: BillingTab[] = [
    {
      id: "subscription",
      label: "Subscription",
      content: (
        <SubscriptionsTable data={data} demoSwitch={onDemoSwitch} />
      ),
    },
    ...(data.plan
      ? [
          {
            id: "plans",
            label: "Plans",
            content: (
              <PlansCard
                current={data.plan.slug}
                canChange={data.canChangePlan}
                nextBillingDate={main?.nextBillingDate ?? null}
                demo={demo}
              />
            ),
          },
        ]
      : []),
    {
      id: "details",
      label: "Billing details",
      content: <BillingDetailsCard billing={data.billing} demo={demo} />,
    },
    {
      id: "invoices",
      label: "Invoices",
      content: (
        <>
          <InvoicesCard data={data} main={main} demo={demo} />
          <PaymentHistoryCard
            payments={data.payments}
            paypalReachable={data.paypalReachable}
          />
        </>
      ),
    },
  ];

  return (
    // Lets the Subscription tab's "Cancel" open the cancel picker.
    <CancelProvider
      subscriptions={data.subscriptions}
      asOf={data.asOf}
      demo={onDemoCancel}
    >
      <div className="flex w-full min-w-0 max-w-[960px] flex-col gap-4">
        {header}

        {/* A failed payment matters more than whichever tab is open. */}
        {data.subscriptions
          .filter((s) => s.problem)
          .map((s) => (
            <PaymentProblem
              key={s.id}
              subscription={s}
              paypalManageUrl={data.paypalManageUrl}
              asOf={data.asOf}
            />
          ))}

        <BillingTabs tabs={tabs} />

        {/* Add-ons are switched off for now (lib/flow/config). */}
        {UPSELL_AND_ADDONS_ENABLED && data.offers.length > 0 && (
          <OffersCard offers={data.offers} username={instagramUsername} />
        )}
      </div>
    </CancelProvider>
  );
}
