import type { Subscription, SubscriptionKind } from "@/lib/billing/types";
import { UPSELL_AND_ADDONS_ENABLED } from "./config";
import type { FlowStage, FlowState } from "./session";

/** The funnel step each kind of subscription is bought at. */
export const CHECKOUT_STAGE: Record<SubscriptionKind, FlowStage> = {
  plan: "signed_up",
  upsell: "paid",
  addon: "upsell_done",
};

/**
 * Moves the funnel on once a subscription is confirmed. Repeating it, or
 * confirming something from an earlier step, changes nothing.
 */
export function afterPurchase(flow: FlowState, bought: Subscription): FlowState {
  if (flow.stage !== CHECKOUT_STAGE[bought.kind]) return flow;
  const done: FlowState = { ...flow, checkout: undefined };
  switch (bought.kind) {
    case "plan":
      return {
        ...done,
        stage: UPSELL_AND_ADDONS_ENABLED ? "paid" : "addons_done",
        plan: bought.items[0],
        subscriptionId: bought.providerSubscriptionId,
      };
    case "upsell":
      return { ...done, stage: "upsell_done" };
    case "addon":
      return { ...done, stage: "addons_done", addons: bought.items };
  }
}
