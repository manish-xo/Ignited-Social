import type { Product, SubscriptionStatus } from "./types";

/** A subscription as the gateway reports it, in our words. */
export interface GatewaySubscription {
  id: string;
  status: SubscriptionStatus;
  /** The signup ID we attached when creating it. */
  reference: string | null;
  /** Null if it's for a plan we no longer sell. */
  product: Product | null;
  /** Regular monthly price, not a trial or first-month one. */
  amount: number | null;
  currency: string | null;
  nextBillingTime: string | null;
  lastPaymentAt: string | null;
  payerEmail: string | null;
  /** Whether it starts with free days. */
  freeTrial: boolean;
}

export interface CreateSubscriptionInput {
  product: Product;
  /** Our signup ID. The gateway hands it back, which proves who it's for. */
  reference: string;
  freeTrial: boolean;
  /** Our page to come back to if approving takes over the whole tab. */
  returnUrl: string;
}

/** A payment taken for a subscription. */
export interface GatewayPayment {
  id: string;
  /** "refunded" covers partly refunded too. */
  status: "paid" | "pending" | "failed" | "refunded";
  amount: number;
  currency: string;
  paidAt: string;
}

/** A webhook exactly as it arrived. */
export interface WebhookRequest {
  headers: Headers;
  /** Not parsed: signatures only match the original text. */
  rawBody: string;
}

/** A webhook that's proven to come from the gateway. */
export interface WebhookEvent {
  id: string;
  type: string;
  /** Null if it isn't about a subscription. */
  subscriptionId: string | null;
  payload: unknown;
  /** For payments and refunds, e.g. "97.00 USD". Only for showing. */
  amount?: string;
}

/**
 * Everything billing needs from a payment gateway. To add one, implement this
 * and register it in ./index.ts; no billing rule or table has to change.
 */
export interface PaymentGateway {
  /** Stored in subscriptions.provider, so never rename it. */
  readonly provider: string;
  /** Charges nothing until the customer approves it. */
  createSubscription(input: CreateSubscriptionInput): Promise<GatewaySubscription>;
  /**
   * Asks to move an active subscription to another product. Returns the page
   * where the customer approves the new price; nothing changes until they do.
   */
  changeProduct(input: {
    id: string;
    product: Product;
    freeTrial: boolean;
    returnUrl: string;
    cancelUrl: string;
  }): Promise<string>;
  /** Null if the gateway has no such subscription. */
  getSubscription(id: string): Promise<GatewaySubscription | null>;
  /** Stops future payments. Already cancelled counts as done. */
  cancelSubscription(id: string, reason: string): Promise<void>;
  /**
   * Charges what's owed after a failed payment and gets billing going again.
   * Only when the customer asks for it. Can't charge more than is owed. Throws
   * "nothing_due" or "payment_declined" if that's the answer.
   */
  payOverdue(id: string): Promise<void>;
  /** Every payment for a subscription since a date. */
  listPayments(subscriptionId: string, since: Date): Promise<GatewayPayment[]>;
  /**
   * Gives a whole payment back and returns the refund's ID, or null if it had
   * already been refunded. Never refunds twice. Throws "refund_refused" only if
   * it's certain that no money moved.
   */
  refundPayment(input: {
    paymentId: string;
    amount: number;
    currency: string;
    idempotencyKey: string;
  }): Promise<string | null>;
  /** Null if it's not a genuine webhook from this gateway. */
  readWebhook(request: WebhookRequest): Promise<WebhookEvent | null>;
}
