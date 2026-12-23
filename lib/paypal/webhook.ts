import type { WebhookEvent, WebhookRequest } from "@/lib/billing/gateway";
import type { paypalFetch } from "./client";

// The parts of a PayPal event we use.
interface PayPalEvent {
  id?: string;
  event_type?: string;
  resource?: {
    id?: string;
    billing_agreement_id?: string;
    amount?: { total?: string; currency?: string };
  };
}

/** What PayPal needs back to check a signature, and the header each is in. */
const SIGNATURE_HEADERS = {
  auth_algo: "paypal-auth-algo",
  cert_url: "paypal-cert-url",
  transmission_id: "paypal-transmission-id",
  transmission_sig: "paypal-transmission-sig",
  transmission_time: "paypal-transmission-time",
};

/** The subscription an event is about: itself, or the one a payment was for. */
function subscriptionIdOf({ event_type, resource }: PayPalEvent) {
  const id = event_type?.startsWith("BILLING.SUBSCRIPTION.")
    ? resource?.id
    : resource?.billing_agreement_id;
  return id ?? null;
}

function amountOf({ event_type, resource }: PayPalEvent) {
  const { total, currency } = resource?.amount ?? {};
  return event_type?.startsWith("PAYMENT.") && total
    ? `${total} ${currency ?? ""}`.trim()
    : undefined;
}

function parse(rawBody: string): PayPalEvent | null {
  try {
    const event = JSON.parse(rawBody);
    return event && typeof event === "object" ? event : null;
  } catch {
    return null;
  }
}

export async function readPayPalWebhook(
  { headers, rawBody }: WebhookRequest,
  request: typeof paypalFetch,
): Promise<WebhookEvent | null> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) {
    throw new Error("Missing PAYPAL_WEBHOOK_ID: PayPal webhooks can't be checked");
  }

  const signature = Object.entries(SIGNATURE_HEADERS).map(
    ([field, header]) => [field, headers.get(header)] as const,
  );
  const event = parse(rawBody);
  // Not from PayPal, so don't bother PayPal with it.
  if (!event?.id || !event.event_type || signature.some(([, v]) => !v)) {
    return null;
  }

  // PayPal must get the event back character for character, so it's put in as
  // text: parsing and re-writing it can break the signature.
  const fields = JSON.stringify({
    ...Object.fromEntries(signature),
    webhook_id: webhookId,
  });
  const { verification_status } = await request(
    "/v1/notifications/verify-webhook-signature",
    {
      method: "POST",
      body: `${fields.slice(0, -1)},"webhook_event":${rawBody}}`,
    },
  );
  if (verification_status !== "SUCCESS") return null;

  return {
    id: event.id,
    type: event.event_type,
    subscriptionId: subscriptionIdOf(event),
    amount: amountOf(event),
    payload: event,
  };
}
