import { BillingError } from "./errors";
import type { GatewayPayment, PaymentGateway } from "./gateway";
import { addMonth, cancelledInReview, latestPayment } from "./payments";
import type { Refund, RefundStore } from "./refund-store";
import type { SubscriptionRepository } from "./repository";
import type { Subscription } from "./types";

interface RefundDependencies {
  gateways: PaymentGateway[];
  repository: Pick<SubscriptionRepository, "findById" | "listBySignup" | "update">;
  store: RefundStore;
  now?: () => Date;
}

/**
 * The payment a customer can ask to get back: the latest one, once they've
 * cancelled what it was for. Null if there isn't one, e.g. they cancelled in
 * the free trial, it's still under review or it has been refunded already.
 */
export function refundablePayment<
  P extends Pick<GatewayPayment, "status" | "amount" | "paidAt">,
>(subscription: Pick<Subscription, "status">, payments: P[]): P | null {
  if (subscription.status !== "cancelled") return null;
  // Failed ones took no money. One still under review counts as the latest, so
  // the month before isn't offered instead.
  const latest = latestPayment(payments.filter((p) => p.status !== "failed"));
  return latest?.status === "paid" && latest.amount > 0 ? latest : null;
}

/** The refund rules: a customer asks, an admin decides. Never automatic. */
export function createRefundService({
  gateways,
  repository,
  store,
  now = () => new Date(),
}: RefundDependencies) {
  const gatewayFor = (provider: string) => {
    const gateway = gateways.find((g) => g.provider === provider);
    if (!gateway) {
      throw new BillingError("unknown_provider", `No gateway: "${provider}"`);
    }
    return gateway;
  };

  const alreadyHandled = () =>
    new BillingError("already_handled", "Not waiting for this any more");

  /**
   * Asks for the latest payment of a cancelled subscription back. Moves no
   * money. Asking again returns the first request.
   */
  async function request(input: {
    signupId: string;
    subscriptionId: string;
    reason: string;
  }): Promise<Refund> {
    const { signupId, subscriptionId, reason } = input;
    const subscription = (await repository.listBySignup(signupId)).find(
      (s) => s.id === subscriptionId,
    );
    if (!subscription) {
      throw new BillingError("not_found", "Not one of this customer's");
    }
    if (subscription.status !== "cancelled") {
      throw new BillingError("not_refundable", `It's ${subscription.status}`);
    }

    // The amount comes from the gateway, never from the browser.
    const payment = refundablePayment(
      subscription,
      await gatewayFor(subscription.provider).listPayments(
        subscription.providerSubscriptionId,
        new Date(subscription.createdAt),
      ),
    );
    if (!payment) {
      throw new BillingError("not_refundable", "No payment to refund");
    }
    return store.insert({
      subscriptionId,
      provider: subscription.provider,
      paymentId: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      reason,
    });
  }

  /**
   * Someone cancelled while their payment was under review, and now it may have
   * gone through: puts it in front of an admin, as if they'd asked. Moves no
   * money. Safe to repeat.
   */
  async function flagCancelledInReview(s: Subscription): Promise<Refund | null> {
    if (!cancelledInReview(s)) return null;
    const payment = refundablePayment(
      s,
      await gatewayFor(s.provider).listPayments(
        s.providerSubscriptionId,
        new Date(s.createdAt),
      ),
    );
    // If the reviewed one failed, the latest is a month they did use.
    const isTheReviewed =
      payment &&
      Date.parse(addMonth(payment.paidAt)) > Date.parse(s.cancelledAt!);
    if (!isTheReviewed) return null;
    return store.insert({
      subscriptionId: s.id,
      provider: s.provider,
      paymentId: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      reason: "Cancelled while the payment was still under review.",
    });
  }

  /**
   * Keeping the money means giving the month it paid for, which ended early if
   * they cancelled while it was under review.
   */
  async function restoreAccess(refund: Refund) {
    const s = await repository.findById(refund.subscriptionId);
    if (!s || !cancelledInReview(s)) return;
    const payments = await gatewayFor(s.provider).listPayments(
      s.providerSubscriptionId,
      new Date(s.createdAt),
    );
    const payment = payments.find((p) => p.id === refund.paymentId);
    if (!payment) throw new Error(`No payment ${refund.paymentId}`);
    await repository.update(s.id, { paidUntil: addMonth(payment.paidAt) });
  }

  /**
   * Sends the money back and ends access to what it paid for. If the gateway's answer never arrives the refund
   * stays "processing"; approving it again finishes it, and can't pay twice.
   */
  async function approve(input: {
    id: string;
    adminId: string;
    note: string | null;
  }): Promise<Refund> {
    const refund = await store.transition(
      input.id,
      ["requested", "processing", "failed"],
      {
        status: "processing",
        note: input.note,
        reviewedBy: input.adminId,
        reviewedAt: now().toISOString(),
      },
    );
    if (!refund) throw alreadyHandled();

    let refundId: string | null;
    try {
      refundId = await gatewayFor(refund.provider).refundPayment({
        paymentId: refund.paymentId,
        amount: refund.amount,
        currency: refund.currency,
        idempotencyKey: refund.id,
      });
      // Before it's marked completed: if this fails, approving again redoes it.
      await repository.update(refund.subscriptionId, {
        paidUntil: now().toISOString(),
      });
    } catch (error) {
      const refused =
        error instanceof BillingError && error.code === "refund_refused";
      await store.transition(refund.id, ["processing"], {
        status: refused ? "failed" : "processing",
        lastError: (error instanceof Error
          ? error.message
          : String(error)
        ).slice(0, 1000),
      });
      throw error;
    }

    const done = { status: "completed", refundId, lastError: null } as const;
    // Null if another admin's click finished it first, which is just as good.
    return (
      (await store.transition(refund.id, ["processing"], done)) ?? {
        ...refund,
        ...done,
      }
    );
  }

  /**
   * Says no. Not possible while one is "processing": the money may already be
   * on its way.
   */
  async function reject(input: {
    id: string;
    adminId: string;
    note: string;
  }): Promise<Refund> {
    const refund = await store.transition(input.id, ["requested", "failed"], {
      status: "rejected",
      note: input.note,
      reviewedBy: input.adminId,
      reviewedAt: now().toISOString(),
    });
    if (!refund) throw alreadyHandled();
    try {
      await restoreAccess(refund);
    } catch (error) {
      // Back on the list, so rejecting again finishes it.
      await store.transition(refund.id, ["rejected"], { status: "requested" });
      throw error;
    }
    return refund;
  }

  return {
    request,
    flagCancelledInReview,
    approve,
    reject,
    listBySubscriptions: store.listBySubscriptions,
    listForReview: store.listForReview,
  };
}
