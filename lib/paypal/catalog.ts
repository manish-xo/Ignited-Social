import { ADDON_OFFERS, getAddonPlanId } from "@/app/Addons/lib/addons";
import type { Product } from "@/lib/billing/types";
import { UPSELL_OFFERS } from "@/lib/upsells";
import { PAYPAL_NO_TRIAL_PLAN_IDS, PAYPAL_PLAN_IDS } from "./plans";

// Which PayPal plan bills which product. Plan IDs stay in here: the rest of
// billing talks about products.

const addonSlugs = ADDON_OFFERS.map((offer) => offer.slug);

interface Offer {
  product: Product;
  planId: string | null | undefined;
  /** Starts with free days. */
  freeTrial?: boolean;
}

const mainPlans = (
  planIds: Record<string, string | undefined>,
  freeTrial: boolean,
): Offer[] =>
  Object.entries(planIds).map(([slug, planId]) => ({
    product: { kind: "plan", items: [slug] },
    planId,
    freeTrial,
  }));

const CATALOG: Offer[] = [
  ...mainPlans(PAYPAL_PLAN_IDS, true),
  ...mainPlans(PAYPAL_NO_TRIAL_PLAN_IDS, false),
  ...UPSELL_OFFERS.map((offer) => ({
    product: { kind: "upsell" as const, items: [offer.slug] },
    planId: offer.paypalPlanId,
  })),
  // Each add-on alone, and all of them as the bundle.
  ...[...addonSlugs.map((slug) => [slug]), addonSlugs].map((items) => ({
    product: { kind: "addon" as const, items },
    planId: getAddonPlanId(items),
  })),
];

/** Drops a stray ";" or space left after the value in the env file. */
const clean = (planId: string | null | undefined) =>
  planId?.replace(/[;\s]+$/, "") || null;

const keyOf = ({ kind, items }: Product) =>
  `${kind}:${[...items].sort().join(",")}`;

export function planIdFor(product: Product, freeTrial: boolean): string | null {
  const entry = CATALOG.find(
    (e) =>
      keyOf(e.product) === keyOf(product) && !!e.freeTrial === freeTrial,
  );
  return clean(entry?.planId);
}

/** What a PayPal plan sells. Undefined if we don't sell it (any more). */
export const offerForPlan = (planId: string): Offer | undefined =>
  CATALOG.find((e) => clean(e.planId) === planId);
