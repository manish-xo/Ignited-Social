import type { BillingPageData } from "../../lib/types";
import PaymentProblem from "./PaymentProblem";
import PlanHero from "./PlanHero";
import SubscriptionsCard from "./SubscriptionsCard";
import BillingDetailsCard from "./BillingDetailsCard";
import PaymentHistoryCard from "./PaymentHistoryCard";
import OffersCard from "./OffersCard";
import { CancelProvider } from "./CancelSubscriptions";

/**
 * The Billing page layout. Used by the real dashboard page and by the
 * /prototype/billing-paper preview (with `onDemoCancel`, so nothing reaches PayPal).
 */
export default function BillingView({
  data,
  instagramUsername,
  onDemoCancel,
}: {
  data: BillingPageData;
  instagramUsername: string | null;
  /** Preview only: handles cancels instead of PayPal (see CancelProvider). */
  onDemoCancel?: (ids: string[]) => void;
}) {
  const main = data.subscriptions.find((s) => s.kind === "plan");

  return (
    // Lets the plan card and each subscription open the cancel picker.
    <CancelProvider
      subscriptions={data.subscriptions}
      asOf={data.asOf}
      demo={onDemoCancel}
    >
      {/* From xl up, Billing details sits in the [data-aside] column on the
          right (there is no profile header on Billing). Below that it comes right after the plan:
          the left column dissolves and `order` puts the card second. */}
      <div className="grid grid-cols-1 items-start gap-4 xl:contents">
        <div className="contents xl:col-start-1 xl:row-start-1 xl:block xl:min-w-0 xl:space-y-4">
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
          {data.plan && (
            <PlanHero
              plan={data.plan}
              main={main}
              nextBillingDate={data.nextBillingDate}
              monthlyTotal={data.monthlyTotal}
              paypalManageUrl={data.paypalManageUrl}
              asOf={data.asOf}
            />
          )}

          {/* Each full width: side by side, the short payment list and the
              tall add-ons grid left a big empty gap and squeezed the cards. */}
          <div className="order-2 min-w-0 space-y-4 xl:order-0">
            <SubscriptionsCard
              subscriptions={data.subscriptions}
              monthlyTotal={data.monthlyTotal}
              asOf={data.asOf}
            />
            <PaymentHistoryCard
              payments={data.payments}
              paypalReachable={data.paypalReachable}
              paypalManageUrl={data.paypalManageUrl}
            />
            <OffersCard offers={data.offers} username={instagramUsername} />
          </div>
        </div>

        <div
          data-aside
          className="order-1 grid min-w-0 content-start gap-3 xl:order-0 xl:col-start-2 xl:row-start-1"
        >
          <BillingDetailsCard
            billing={data.billing}
            paypalManageUrl={data.paypalManageUrl}
          />
        </div>
      </div>
    </CancelProvider>
  );
}
