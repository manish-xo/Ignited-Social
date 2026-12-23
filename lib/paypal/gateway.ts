import { BillingError } from "@/lib/billing/errors";
import type {
  GatewayPayment,
  GatewaySubscription,
  PaymentGateway,
} from "@/lib/billing/gateway";
import type { Product, SubscriptionStatus } from "@/lib/billing/types";
import { offerForPlan, planIdFor } from "./catalog";
import { PayPalApiError, paypalFetch } from "./client";
import { paymentProblem, type PayPalBillingInfo } from "./payment-problem";
import { readPayPalWebhook } from "./webhook";

// The parts of PayPal's subscription response we use.
interface PayPalSubscription {
  id: string;
  status: string;
  plan_id: string;
  custom_id?: string;
  subscriber?: { email_address?: string };
  billing_info?: PayPalBillingInfo;
  /** Only with ?fields=plan. */
  plan?: {
    billing_cycles?: {
      tenure_type: string;
      pricing_scheme?: {
        fixed_price?: { value: string; currency_code: string };
      };
    }[];
  };
}

interface PayPalTransaction {
  id: string;
  status: string;
  time: string;
  amount_with_breakdown?: {
    gross_amount?: { value: string; currency_code: string };
  };
}

const PAYMENT_STATUS: Record<string, GatewayPayment["status"]> = {
  COMPLETED: "paid",
  PARTIALLY_REFUNDED: "refunded",
  REFUNDED: "refunded",
  DECLINED: "failed",
};

/** PayPal answers these when a request can't be done. Others may be temporary. */
const REFUSED = [400, 403, 404, 422];

const STATUS: Record<string, SubscriptionStatus> = {
  APPROVAL_PENDING: "pending",
  // The customer has agreed; PayPal turns it ACTIVE a few seconds later.
  APPROVED: "active",
  ACTIVE: "active",
  SUSPENDED: "past_due",
  CANCELLED: "cancelled",
  EXPIRED: "expired",
};

/** PayPal's limit for a cancellation reason. */
const MAX_REASON_LENGTH = 127;

function toGatewaySubscription(sub: PayPalSubscription): GatewaySubscription {
  const known = STATUS[sub.status];
  if (!known) throw new Error(`Unknown PayPal status: ${sub.status}`);
  const status =
    known === "active" && paymentProblem(sub.billing_info) ? "past_due" : known;
  const offer = offerForPlan(sub.plan_id);
  const price = sub.plan?.billing_cycles?.find(
    (cycle) => cycle.tenure_type === "REGULAR",
  )?.pricing_scheme?.fixed_price;

  return {
    id: sub.id,
    status,
    reference: sub.custom_id ?? null,
    product: offer?.product ?? null,
    freeTrial: !!offer?.freeTrial,
    amount: price ? Number(price.value) : null,
    currency: price?.currency_code ?? null,
    nextBillingTime: sub.billing_info?.next_billing_time ?? null,
    lastPaymentAt: sub.billing_info?.last_payment?.time ?? null,
    payerEmail: sub.subscriber?.email_address?.toLowerCase() ?? null,
  };
}

/** No such subscription, or not even shaped like a PayPal ID. */
const isUnknownId = (error: PayPalApiError) =>
  error.status === 404 || error.issue === "INVALID_PARAMETER_SYNTAX";

const pathTo = (id: string) =>
  `/v1/billing/subscriptions/${encodeURIComponent(id)}`;

function planFor(product: Product, freeTrial: boolean): string {
  const planId = planIdFor(product, freeTrial);
  if (planId) return planId;
  throw new BillingError(
    "unknown_product",
    `No PayPal plan for ${product.kind} ${product.items.join(", ")} ${freeTrial ? "with" : "without"} a free trial`,
  );
}

export function createPayPalGateway(
  request: typeof paypalFetch = paypalFetch,
): PaymentGateway {
  return {
    provider: "paypal",

    readWebhook: (webhook) => readPayPalWebhook(webhook, request),

    async createSubscription({ product, reference, freeTrial, returnUrl }) {
      const planId = planFor(product, freeTrial);
      // PayPal ignores PayPal-Request-Id here: repeating a request makes a
      // second subscription. The database is what prevents duplicates.
      const sub: PayPalSubscription = await request("/v1/billing/subscriptions", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          plan_id: planId,
          custom_id: reference,
          // Without this, a buyer who agreed was sent back to PayPal's login
          // page and the subscription stayed unapproved.
          application_context: {
            return_url: returnUrl,
            cancel_url: returnUrl,
            shipping_preference: "NO_SHIPPING",
            user_action: "SUBSCRIBE_NOW",
          },
        }),
      });
      return toGatewaySubscription(sub);
    },

    async changeProduct({ id, product, freeTrial, returnUrl, cancelUrl }) {
      const answer: { links?: { href: string; rel: string }[] } | null =
        await request(`${pathTo(id)}/revise`, {
          method: "POST",
          body: JSON.stringify({
            plan_id: planFor(product, freeTrial),
            application_context: {
              brand_name: "Ignited Social",
              shipping_preference: "NO_SHIPPING",
              return_url: returnUrl,
              cancel_url: cancelUrl,
            },
          }),
        });
      const approve = answer?.links?.find((link) => link.rel === "approve");
      if (!approve) throw new Error(`PayPal sent no approval link for ${id}`);
      return approve.href;
    },

    async getSubscription(id) {
      try {
        return toGatewaySubscription(await request(`${pathTo(id)}?fields=plan`));
      } catch (error) {
        if (error instanceof PayPalApiError && isUnknownId(error)) return null;
        throw error;
      }
    },

    async cancelSubscription(id, reason) {
      try {
        await request(`${pathTo(id)}/cancel`, {
          method: "POST",
          body: JSON.stringify({ reason: reason.slice(0, MAX_REASON_LENGTH) }),
        });
      } catch (error) {
        // PayPal refuses to cancel twice. Make sure that's why it refused.
        if (
          error instanceof PayPalApiError &&
          error.issue === "SUBSCRIPTION_STATUS_INVALID"
        ) {
          const sub: PayPalSubscription = await request(pathTo(id));
          if (["CANCELLED", "EXPIRED"].includes(sub.status)) return;
        }
        throw error;
      }
    },

    async payOverdue(id) {
      const sub: PayPalSubscription = await request(pathTo(id));
      const problem = paymentProblem(sub.billing_info);
      const suspended = sub.status === "SUSPENDED";
      // Suspended with nothing owed: an earlier try took the money but didn't
      // get as far as restarting it. One we paused ourselves never failed.
      const restart = suspended && !!sub.billing_info?.last_failed_payment;
      if (!problem?.owed && !restart) {
        throw new BillingError("nothing_due", `${sub.status}, nothing owed`);
      }

      if (problem?.owed) {
        const { owed, currency } = problem;
        // PayPal won't take more than is owed, so this can't charge twice. The
        // key is only for the same click arriving twice.
        const minute = Math.floor(Date.now() / 60_000);
        let payment: { status?: string } | null;
        try {
          payment = await request(`${pathTo(id)}/capture`, {
            method: "POST",
            headers: { "PayPal-Request-Id": `${id}-${owed}-${minute}` },
            body: JSON.stringify({
              note: "Overdue subscription payment",
              capture_type: "OUTSTANDING_BALANCE",
              amount: { value: owed.toFixed(2), currency_code: currency },
            }),
          });
        } catch (error) {
          if (error instanceof PayPalApiError && error.status === 422) {
            throw new BillingError(
              "payment_declined",
              error.issue ?? error.message,
            );
          }
          throw error;
        }
        if (payment?.status === "DECLINED") {
          throw new BillingError("payment_declined", "DECLINED");
        }
      }

      if (suspended) {
        await request(`${pathTo(id)}/activate`, {
          method: "POST",
          body: JSON.stringify({ reason: "The customer paid what was owed" }),
        });
      }
    },

    async listPayments(subscriptionId, since) {
      const query = new URLSearchParams({
        // A day early, in case our clocks differ.
        start_time: new Date(since.getTime() - 86_400_000).toISOString(),
        end_time: new Date().toISOString(),
      });
      let answer: { transactions?: PayPalTransaction[] } | null;
      try {
        answer = await request(
          `${pathTo(subscriptionId)}/transactions?${query}`,
        );
      } catch (error) {
        // PayPal's answer for one that never got as far as a payment.
        if (error instanceof PayPalApiError && isUnknownId(error)) return [];
        throw error;
      }
      return (answer?.transactions ?? []).map((t) => ({
        id: t.id,
        status: PAYMENT_STATUS[t.status] ?? "pending",
        amount: Number(t.amount_with_breakdown?.gross_amount?.value ?? 0),
        currency: t.amount_with_breakdown?.gross_amount?.currency_code ?? "USD",
        paidAt: t.time,
      }));
    },

    async refundPayment({ paymentId, amount, currency, idempotencyKey }) {
      try {
        // Always the full amount, so PayPal itself refuses a second refund.
        const refund: { id: string; status: string } = await request(
          `/v2/payments/captures/${encodeURIComponent(paymentId)}/refund`,
          {
            method: "POST",
            headers: {
              "PayPal-Request-Id": idempotencyKey,
              Prefer: "return=representation",
            },
            body: JSON.stringify({
              amount: { value: amount.toFixed(2), currency_code: currency },
            }),
          },
        );
        // PENDING is accepted too: PayPal pays it once our balance allows.
        if (["FAILED", "CANCELLED"].includes(refund.status)) {
          throw new BillingError("refund_refused", `Refund ${refund.status}`);
        }
        return refund.id;
      } catch (error) {
        if (!(error instanceof PayPalApiError)) throw error;
        if (error.issue === "CAPTURE_FULLY_REFUNDED") return null;
        if (!REFUSED.includes(error.status)) throw error;
        throw new BillingError("refund_refused", error.issue ?? error.message);
      }
    },
  };
}
