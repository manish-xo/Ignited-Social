import { Suspense } from "react";
import { getDashboardUser, getShellData } from "../../lib/session";
import { getBillingData } from "../../lib/get-billing-data";
import BillingView from "../../_components/billing/BillingView";
import BillingHeader from "../../_components/billing/BillingHeader";

export default async function BillingPage() {
  const [data, shell, { instagramUsername }] = await Promise.all([
    getBillingData(),
    getShellData(),
    getDashboardUser(),
  ]);

  return (
    <BillingView
      data={data}
      instagramUsername={instagramUsername}
      header={
        // Reads ?plan_change= (back from PayPal), so it needs a boundary.
        <Suspense>
          <BillingHeader shell={shell} />
        </Suspense>
      }
    />
  );
}
