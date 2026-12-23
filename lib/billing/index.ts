import "server-only";
import { syncAccount } from "@/lib/accounts";
import { createPayPalGateway } from "@/lib/paypal/gateway";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseRefundStore } from "./refund-store";
import { createRefundService } from "./refunds";
import { createSupabaseRepository } from "./repository";
import { createBillingService } from "./service";
import { logWebhookStep } from "./webhook-log";
import { createSupabaseWebhookStore } from "./webhook-store";
import { createWebhookService } from "./webhooks";

const gateways = [createPayPalGateway()];
const repository = createSupabaseRepository(supabaseAdmin);

// The only place that picks the gateway and the database. To switch gateways,
// add the new one here and make it the default; keep the old one in the list
// while it still bills anyone.
export const billing = createBillingService({
  gateways,
  defaultProvider: "paypal",
  repository,
});

export const refunds = createRefundService({
  gateways,
  repository,
  store: createSupabaseRefundStore(supabaseAdmin),
});

export const webhooks = createWebhookService({
  gateways,
  store: createSupabaseWebhookStore(supabaseAdmin),
  onSubscriptionChanged: async (provider, id) => {
    const subscription = await billing.syncSubscription(provider, id);
    if (subscription) {
      await refunds.flagCancelledInReview(subscription);
      await syncAccount(subscription);
    }
    return subscription;
  },
  onStep: logWebhookStep,
});

export { BillingError } from "./errors";
export { accessUntil, hasAccess } from "./access";
export { latestPayment } from "./payments";
export { refundablePayment } from "./refunds";
export { isRunning } from "./service";
