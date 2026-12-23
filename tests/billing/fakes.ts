import type {
  GatewayPayment,
  GatewaySubscription,
  PaymentGateway,
} from "@/lib/billing/gateway";
import type { Refund, RefundStore } from "@/lib/billing/refund-store";
import type { SubscriptionRepository } from "@/lib/billing/repository";
import type { Subscription } from "@/lib/billing/types";
import type { UnfinishedEvent, WebhookStore } from "@/lib/billing/webhook-store";

/** A gateway in memory. Change `subscriptions` to act as the customer. */
export function fakeGateway(provider = "paypal") {
  const subscriptions = new Map<string, GatewaySubscription>();
  const cancelCalls: string[] = [];
  const failCancelFor = new Set<string>();
  /** By subscription ID. */
  const payments = new Map<string, GatewayPayment[]>();
  const refundCalls: { paymentId: string; amount: number }[] = [];
  const overdueCalls: string[] = [];
  /** Thrown by the next refund or overdue payment. */
  const nextRefund: { error: Error | null } = { error: null };
  const changeCalls: { id: string; items: string[]; freeTrial: boolean }[] = [];
  let created = 0;

  const gateway: PaymentGateway = {
    provider,
    async createSubscription({ product, reference, freeTrial }) {
      const sub: GatewaySubscription = {
        id: `${provider}-${++created}`,
        status: "pending",
        reference,
        product,
        amount: 97,
        currency: "USD",
        nextBillingTime: null,
        lastPaymentAt: null,
        payerEmail: "payer@example.com",
        freeTrial,
      };
      subscriptions.set(sub.id, sub);
      return { ...sub };
    },
    async changeProduct({ id, product, freeTrial }) {
      changeCalls.push({ id, items: product.items, freeTrial });
      return `https://gateway.example/approve/${id}`;
    },
    async getSubscription(id) {
      const sub = subscriptions.get(id);
      return sub ? { ...sub } : null;
    },
    async cancelSubscription(id) {
      cancelCalls.push(id);
      if (failCancelFor.has(id)) throw new Error("gateway is down");
      set(id, { status: "cancelled", nextBillingTime: null });
    },
    async payOverdue(id) {
      overdueCalls.push(id);
      const { error } = nextRefund;
      nextRefund.error = null;
      if (error) throw error;
      set(id, { status: "active" });
    },
    async listPayments(id) {
      return payments.get(id) ?? [];
    },
    async refundPayment({ paymentId, amount }) {
      refundCalls.push({ paymentId, amount });
      const { error } = nextRefund;
      nextRefund.error = null;
      if (error) throw error;
      return `refund-${paymentId}`;
    },
    // The body is the subscription ID; "forged" stands for a bad signature.
    async readWebhook({ headers, rawBody }) {
      if (rawBody === "forged") return null;
      return {
        id: headers.get("event-id") ?? "",
        type: "changed",
        subscriptionId: rawBody || null,
        payload: {},
      };
    },
  };

  const set = (id: string, changes: Partial<GatewaySubscription>) =>
    subscriptions.set(id, { ...subscriptions.get(id)!, ...changes });
  const approve = (id: string, changes: Partial<GatewaySubscription> = {}) =>
    set(id, {
      status: "active",
      nextBillingTime: "2027-01-22T10:00:00.000Z",
      ...changes,
    });

  return {
    gateway,
    subscriptions,
    cancelCalls,
    failCancelFor,
    payments,
    refundCalls,
    overdueCalls,
    changeCalls,
    nextRefund,
    set,
    approve,
  };
}

/** The table in memory, with the same uniqueness rules as the database. */
export function fakeRepository() {
  const rows: Subscription[] = [];
  const unfinished = (s: Subscription) =>
    ["pending", "active", "past_due"].includes(s.status);

  const repository: SubscriptionRepository = {
    async findById(id) {
      const row = rows.find((r) => r.id === id);
      return row ? { ...row } : null;
    },
    async findByProviderId(provider, id) {
      const row = rows.find(
        (r) => r.provider === provider && r.providerSubscriptionId === id,
      );
      return row ? { ...row } : null;
    },
    async listBySignup(signupId) {
      return rows
        .filter((r) => r.signupId === signupId)
        .map((r) => ({ ...r }))
        .reverse();
    },
    async listRunningPlans({ signupIds, email }) {
      return rows.filter(
        (r) =>
          r.kind === "plan" &&
          ["active", "past_due"].includes(r.status) &&
          (signupIds.includes(r.signupId ?? "") || r.email === email),
      );
    },
    async hasHadPlan({ signupId, email, instagramUsername }) {
      return rows.some(
        (r) =>
          r.kind === "plan" &&
          ["active", "past_due", "cancelled"].includes(r.status) &&
          (r.signupId === signupId ||
            (!!email && r.email === email) ||
            (!!instagramUsername && r.instagramUsername === instagramUsername)),
      );
    },
    async listDueForSync({ now, pendingSince, limit }) {
      return rows
        .filter((r) =>
          r.status === "pending"
            ? Date.parse(r.createdAt) < pendingSince.getTime()
            : ["active", "past_due"].includes(r.status) &&
              (!r.paidUntil || Date.parse(r.paidUntil) < now.getTime()),
        )
        .slice(0, limit)
        .map((r) => ({ ...r }));
    },
    async insert(subscription) {
      const existing = rows.find(
        (r) =>
          (r.provider === subscription.provider &&
            r.providerSubscriptionId === subscription.providerSubscriptionId) ||
          (r.signupId === subscription.signupId &&
            r.kind === subscription.kind &&
            r.kind !== "addon" &&
            unfinished(r)),
      );
      if (existing) return { subscription: { ...existing }, created: false };
      const row: Subscription = {
        ...subscription,
        id: `row-${rows.length + 1}`,
        createdAt: "2026-12-22T00:00:00.000Z",
        updatedAt: "2026-12-22T00:00:00.000Z",
      };
      rows.push(row);
      return { subscription: { ...row }, created: true };
    },
    async update(id, changes) {
      const row = rows.find((r) => r.id === id);
      if (!row) throw new Error(`No row ${id}`);
      const updated = { ...row, ...changes };
      const taken = rows.some(
        (r) =>
          r !== row &&
          r.signupId === row.signupId &&
          r.kind === row.kind &&
          r.kind !== "addon" &&
          unfinished(r) &&
          unfinished(updated),
      );
      if (taken) throw new Error("duplicate key: subscriptions_one_open_idx");
      return { ...Object.assign(row, updated) };
    },
  };
  return { repository, rows };
}

/** The webhook table in memory. */
export function fakeWebhookStore() {
  const events = new Map<
    string,
    UnfinishedEvent & { status: string; error?: string }
  >();
  const keyOf = (provider: string, id: string) => `${provider}:${id}`;
  const finish = (event: UnfinishedEvent, status: string, error?: string) => {
    const key = keyOf(event.provider, event.id);
    events.set(key, { ...event, attempts: event.attempts + 1, status, error });
  };

  const store: WebhookStore = {
    async receive(provider, { id, subscriptionId }) {
      const key = keyOf(provider, id);
      const event = events.get(key) ?? {
        provider,
        id,
        subscriptionId,
        attempts: 0,
        status: "received",
      };
      events.set(key, event);
      return event.status === "processed" ? null : event;
    },
    async markProcessed(event) {
      finish(event, "processed");
    },
    async markFailed(event, error) {
      finish(event, "failed", error);
    },
    async listUnfinished({ maxAttempts, limit }) {
      return [...events.values()]
        .filter((e) => e.status !== "processed" && e.attempts < maxAttempts)
        .slice(0, limit);
    },
  };
  return { store, events };
}

/** The refund table in memory. */
export function fakeRefundStore() {
  const rows: Refund[] = [];
  const store: RefundStore = {
    async insert(refund) {
      const existing = rows.find((r) => r.paymentId === refund.paymentId);
      if (existing) return { ...existing };
      const row: Refund = {
        ...refund,
        id: `r${rows.length + 1}`,
        refundId: null,
        status: "requested",
        note: null,
        lastError: null,
        reviewedBy: null,
        reviewedAt: null,
        createdAt: "2026-12-23T00:00:00.000Z",
      };
      rows.push(row);
      return { ...row };
    },
    async transition(id, from, changes) {
      const row = rows.find((r) => r.id === id && from.includes(r.status));
      return row ? { ...Object.assign(row, changes) } : null;
    },
    async listBySubscriptions(ids) {
      return rows.filter((r) => ids.includes(r.subscriptionId));
    },
    async listForReview() {
      throw new Error("not used in tests");
    },
  };
  return { store, rows };
}
