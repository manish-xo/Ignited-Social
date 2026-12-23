import { BillingError } from "./errors";
import type { PaymentGateway, WebhookRequest } from "./gateway";
import type { Subscription } from "./types";
import type { WebhookStep } from "./webhook-log";
import type { UnfinishedEvent, WebhookStore } from "./webhook-store";

interface WebhookDependencies {
  gateways: PaymentGateway[];
  store: WebhookStore;
  /**
   * Called with the subscription an event is about. Must read its state from
   * the gateway and be safe to repeat: events can come twice or out of order.
   */
  onSubscriptionChanged: (
    provider: string,
    subscriptionId: string,
  ) => Promise<Subscription | null>;
  /** Told about every step, e.g. to log it. */
  onStep?: (step: WebhookStep) => void;
}

export type WebhookResult =
  | { status: "invalid" }
  | { status: "duplicate" | "processed"; subscriptionId: string | null };

/** After this many tries an event needs a person to look at it. */
const MAX_ATTEMPTS = 30;

export function createWebhookService({
  gateways,
  store,
  onSubscriptionChanged,
  onStep = () => {},
}: WebhookDependencies) {
  const process = async (event: UnfinishedEvent) => {
    const startedAt = Date.now();
    const timing = () => ({ eventId: event.id, ms: Date.now() - startedAt });
    let subscription: Subscription | null = null;
    try {
      if (event.subscriptionId) {
        subscription = await onSubscriptionChanged(
          event.provider,
          event.subscriptionId,
        );
      }
    } catch (error) {
      onStep({ step: "failed", ...timing(), error });
      await store.markFailed(event, String(error));
      throw error;
    }
    await store.markProcessed(event);
    onStep({ step: "processed", ...timing(), subscription });
  };

  /**
   * Checks a webhook is genuine, saves it and acts on it once. Throws if acting
   * on it fails, so the gateway sends it again.
   */
  async function receive(
    provider: string,
    request: WebhookRequest,
  ): Promise<WebhookResult> {
    const gateway = gateways.find((g) => g.provider === provider);
    if (!gateway) {
      throw new BillingError("unknown_provider", `No gateway: "${provider}"`);
    }
    onStep({ step: "received", provider });
    const event = await gateway.readWebhook(request);
    if (!event) {
      onStep({ step: "rejected", provider });
      return { status: "invalid" };
    }
    onStep({ step: "verified", event });

    const { subscriptionId } = event;
    const unfinished = await store.receive(provider, event);
    if (!unfinished) {
      onStep({ step: "duplicate", eventId: event.id });
      return { status: "duplicate", subscriptionId };
    }
    await process(unfinished);
    return { status: "processed", subscriptionId };
  }

  /** Tries saved events again that failed or were cut off halfway. */
  async function retryUnfinished(limit: number) {
    const events = await store.listUnfinished({
      maxAttempts: MAX_ATTEMPTS,
      limit,
    });
    let failed = 0;
    for (const event of events) {
      try {
        await process(event);
      } catch (error) {
        failed++;
        console.error(`Webhook ${event.provider} ${event.id}:`, error);
      }
    }
    return { retried: events.length, failed };
  }

  return { receive, retryUnfinished };
}
