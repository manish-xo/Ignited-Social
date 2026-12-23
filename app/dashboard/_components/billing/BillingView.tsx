import type { ReactNode } from "react";
import { UPSELL_AND_ADDONS_ENABLED } from "@/lib/flow/config";
import type { BillingPageData } from "../../lib/types";
import PaymentProblem from "./PaymentProblem";
import BillingDetailsCard from "./BillingDetailsCard";
import SubscriptionCard from "./SubscriptionCard";
import PlansCard from "./PlansCard";
import InvoicesCard from "./InvoicesCard";
import PaymentHistoryCard from "./PaymentHistoryCard";
import OffersCard from "./OffersCard";
import { CancelProvider } from "./CancelSubscriptions";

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
}: {
  data: BillingPageData;
  instagramUsername: string | null;
  /** The page title row (title, account switcher, help). */
  header?: ReactNode;
  /** Preview only: handles cancels instead of PayPal (see CancelProvider). */
  onDemoCancel?: (ids: string[]) => void;
}) {
  const demo = !!onDemoCancel;
  const main = data.subscriptions.find((s) => s.kind === "plan");

  return (
    // Lets the Subscription card's "Cancel" open the cancel picker.
    <CancelProvider
      subscriptions={data.subscriptions}
      asOf={data.asOf}
      demo={onDemoCancel}
    >
      <div className="grid min-w-0 gap-4">
        {header}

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

        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <BillingDetailsCard billing={data.billing} demo={demo} />
          <SubscriptionCard
            data={data}
            main={main}
            username={instagramUsername}
          />
        </div>

        {data.plan && (
          <PlansCard
            current={data.plan.slug}
            canChange={data.canChangePlan}
            nextBillingDate={main?.nextBillingDate ?? null}
            demo={demo}
          />
        )}

        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <InvoicesCard data={data} main={main} demo={demo} />
          <PaymentHistoryCard
            payments={data.payments}
            paypalReachable={data.paypalReachable}
          />
        </div>

        {/* Add-ons are switched off for now (lib/flow/config). */}
        {UPSELL_AND_ADDONS_ENABLED && data.offers.length > 0 && (
          <OffersCard offers={data.offers} username={instagramUsername} />
        )}
      </div>
    </CancelProvider>
  );
}
