import { BillingError } from "./errors";
import type { GatewaySubscription, PaymentGateway } from "./gateway";
import { addMonth, latestPayment } from "./payments";
import type { PlanOwner, SubscriptionRepository } from "./repository";
import type {
  CustomerDetails,
  Product,
  Subscription,
  SubscriptionChanges,
} from "./types";

interface BillingDependencies {
  /** Every gateway that bills someone, including ones no longer sold through. */
  gateways: PaymentGateway[];
  /** The one new subscriptions go through. */
  defaultProvider: string;
  repository: SubscriptionRepository;
  now?: () => Date;
}

export interface CancelResult {
  cancelled: Subscription[];
  failed: Subscription[];
}

/** A checkout not approved within this is closed. */
const ABANDONED_AFTER_MS = 3 * 24 * 60 * 60 * 1000;
/** A few at a time, so the gateway doesn't rate-limit us. */
const SYNC_CONCURRENCY = 5;

const NO_DETAILS: CustomerDetails = {
  email: null,
  fullName: null,
  country: null,
  postalCode: null,
  addressLine1: null,
  addressLine2: null,
  city: null,
  state: null,
  instagramUsername: null,
};

/** The billing details a customer can change after checkout. */
type EditableDetails = Pick<
  CustomerDetails,
  | "fullName"
  | "country"
  | "postalCode"
  | "addressLine1"
  | "addressLine2"
  | "city"
  | "state"
>;

const editableDetails = (c: CustomerDetails): EditableDetails => ({
  fullName: c.fullName,
  country: c.country,
  postalCode: c.postalCode,
  addressLine1: c.addressLine1,
  addressLine2: c.addressLine2,
  city: c.city,
  state: c.state,
});

export const isRunning = (s: Subscription) =>
  s.status === "active" || s.status === "past_due";

const sameItems = (a: Product, b: Product) =>
  a.items.length === b.items.length &&
  a.items.every((item) => b.items.includes(item));

/**
 * Whether a customer can't have both. One plan and one content upsell at a
 * time; add-ons only clash when they include the same one.
 */
const clashes = (a: Product, b: Product) =>
  a.kind === b.kind &&
  (a.kind !== "addon" || a.items.some((item) => b.items.includes(item)));

/** How long the customer has paid (or has a trial) for. */
function paidUntil(
  remote: GatewaySubscription,
  known: string | null,
): string | null {
  // Only while active: after a failed payment the next date is unpaid.
  if (remote.status === "active" && remote.nextBillingTime) {
    return remote.nextBillingTime;
  }
  if (known) return known;
  return remote.lastPaymentAt ? addMonth(remote.lastPaymentAt) : null;
}

/** The billing rules. Knows no gateway or database, only their interfaces. */
export function createBillingService({
  gateways,
  defaultProvider,
  repository,
  now = () => new Date(),
}: BillingDependencies) {
  const gatewayFor = (provider: string) => {
    const gateway = gateways.find((g) => g.provider === provider);
    if (!gateway) {
      throw new BillingError("unknown_provider", `No gateway: "${provider}"`);
    }
    return gateway;
  };

  /** What the gateway says now, as columns to save. */
  const changesFrom = (
    remote: GatewaySubscription,
    saved?: Subscription,
  ): SubscriptionChanges => ({
    // The customer can move to another plan.
    ...(remote.product &&
      remote.product.kind === saved?.kind && { items: remote.product.items }),
    status: remote.status,
    amount: remote.amount ?? saved?.amount ?? null,
    currency: remote.currency ?? saved?.currency ?? "USD",
    nextBillingTime: remote.nextBillingTime,
    lastPaymentAt: remote.lastPaymentAt ?? saved?.lastPaymentAt ?? null,
    paidUntil: paidUntil(remote, saved?.paidUntil ?? null),
    cancelledAt:
      remote.status === "cancelled"
        ? (saved?.cancelledAt ?? now().toISOString())
        : null,
  });

  const save = async (
    provider: string,
    remote: GatewaySubscription,
    signupId: string,
    product: Product,
    customer: CustomerDetails,
  ) => {
    const { subscription } = await repository.insert({
      ...customer,
      ...product,
      signupId,
      provider,
      providerSubscriptionId: remote.id,
      status: remote.status,
      amount: remote.amount,
      currency: remote.currency ?? "USD",
      nextBillingTime: remote.nextBillingTime,
      lastPaymentAt: remote.lastPaymentAt,
      paidUntil: paidUntil(remote, null),
      cancelledAt: remote.status === "cancelled" ? now().toISOString() : null,
      cancelReason: null,
    });
    return subscription;
  };

  /** Whether the gateway is still checking the last payment. */
  const paymentInReview = async (s: Subscription) => {
    const payments = await gatewayFor(s.provider).listPayments(
      s.providerSubscriptionId,
      new Date(s.createdAt),
    );
    return latestPayment(payments)?.status === "pending";
  };

  /** Brings our row in line with the gateway. */
  const refresh = async (saved: Subscription, remote: GatewaySubscription) => {
    // We gave up on this checkout. Only the customer approving it revives it.
    if (saved.status === "expired" && remote.status === "pending") return saved;
    const changes = changesFrom(remote, saved);
    // Cancelled at the gateway. See cancelledInReview.
    if (
      changes.status === "cancelled" &&
      isRunning(saved) &&
      (await paymentInReview(saved))
    ) {
      changes.paidUntil = changes.cancelledAt;
    }
    return repository.update(saved.id, changes);
  };

  const expire = (s: Subscription) =>
    repository.update(s.id, { status: "expired" });

  const alreadySubscribed = () =>
    new BillingError("already_subscribed", "This is already subscribed to");

  /**
   * Saves a subscription the gateway says is running, making sure it's the
   * customer's only one. If another is already running, this one is stopped so
   * they don't pay twice, and null is returned.
   */
  const activate = async (
    provider: string,
    remote: GatewaySubscription,
    signupId: string,
    product: Product,
    saved: Subscription | null,
  ): Promise<Subscription | null> => {
    const isThisOne = (s: Subscription) =>
      s.provider === provider && s.providerSubscriptionId === remote.id;
    const stop = async () => {
      await gatewayFor(provider).cancelSubscription(
        remote.id,
        "Duplicate subscription",
      );
      if (saved) {
        await repository.update(saved.id, {
          status: "cancelled",
          cancelledAt: now().toISOString(),
          cancelReason: "Duplicate subscription",
        });
      }
      return null;
    };

    const others = (await repository.listBySignup(signupId)).filter(
      (s) => !isThisOne(s) && clashes(s, product),
    );
    if (others.some(isRunning)) return stop();
    // Checkouts they started but didn't finish: this is the one they chose.
    await Promise.all(others.filter((s) => s.status === "pending").map(expire));

    if (saved) return refresh(saved, remote);
    const kept = await save(provider, remote, signupId, product, {
      ...NO_DETAILS,
      email: remote.payerEmail,
    });
    // Another one was saved in the moment since we looked.
    return isThisOne(kept) ? kept : stop();
  };

  /** The free trial is for new customers: one per signup, email and Instagram. */
  const canHaveFreeTrial = async (owner: PlanOwner) =>
    !(await repository.hasHadPlan(owner));

  /**
   * Starts a subscription for the customer to approve, or returns the one
   * they've already started. Refuses if they already have what they're buying,
   * or if `freeTrial` (what the page told them) isn't what they'd get.
   * `existingCustomer` is for an extra Instagram account: never a free trial.
   */
  async function startCheckout(input: {
    signupId: string;
    product: Product;
    customer: CustomerDetails;
    freeTrial: boolean;
    existingCustomer?: boolean;
    returnUrl: string;
  }): Promise<Subscription> {
    const { signupId, product, customer, freeTrial, returnUrl } = input;
    const gateway = gatewayFor(defaultProvider);
    const clashing = (await repository.listBySignup(signupId)).filter((s) =>
      clashes(s, product),
    );
    if (clashing.some(isRunning)) throw alreadySubscribed();
    const deserved =
      product.kind === "plan" &&
      !input.existingCustomer &&
      (await canHaveFreeTrial({ signupId, ...customer }));
    if (freeTrial !== deserved) {
      throw new BillingError("offer_changed", `Free trial: ${deserved}`);
    }

    for (const pending of clashing.filter((s) => s.status === "pending")) {
      const remote = await gatewayFor(pending.provider).getSubscription(
        pending.providerSubscriptionId,
      );
      // Approved in the meantime, e.g. in another tab.
      if (remote && remote.status !== "pending") {
        if (isRunning(await refresh(pending, remote))) throw alreadySubscribed();
        continue;
      }
      // What the gateway would bill for, not what we saved: a checkout started
      // before a price change is still at the old price, so it isn't reused.
      const reusable =
        remote?.product &&
        remote.freeTrial === freeTrial &&
        pending.provider === gateway.provider &&
        sameItems(remote.product, product);
      // Same checkout, but the details may have changed since (e.g. they
      // closed PayPal, fixed the address and tried again).
      if (reusable) {
        return repository.update(pending.id, editableDetails(customer));
      }
      await expire(pending);
    }

    const remote = await gateway.createSubscription({
      product,
      reference: signupId,
      freeTrial,
      returnUrl,
    });
    const saved = await save(
      gateway.provider,
      remote,
      signupId,
      product,
      customer,
    );
    // Two tabs at once: the database kept the other tab's. Ours was never
    // approved, so it never charges; carry on with the one that was kept.
    if (isRunning(saved)) throw alreadySubscribed();
    // The other tab was buying something else. Start over, which drops it.
    if (!sameItems(saved, product)) return startCheckout(input);
    return saved;
  }

  /**
   * Checks with the gateway that the customer really approved the subscription
   * and that it's theirs, then saves it. Safe to repeat.
   */
  async function confirmCheckout(input: {
    signupId: string;
    provider: string;
    providerSubscriptionId: string;
  }): Promise<Subscription> {
    const { signupId, provider, providerSubscriptionId } = input;
    const gateway = gatewayFor(provider);
    const [remote, saved] = await Promise.all([
      gateway.getSubscription(providerSubscriptionId),
      repository.findByProviderId(provider, providerSubscriptionId),
    ]);

    if (!remote) {
      throw new BillingError("not_found", "The gateway has no such subscription");
    }
    if (
      remote.reference !== signupId ||
      (saved && saved.signupId !== signupId)
    ) {
      throw new BillingError("not_owner", "This belongs to another signup");
    }
    // "past_due" is approved too: the first payment failed, which they can fix
    // from the billing page.
    if (remote.status !== "active" && remote.status !== "past_due") {
      throw new BillingError("not_approved", `It's ${remote.status}`);
    }

    const product = saved ?? remote.product;
    if (!product) {
      throw new BillingError("unknown_product", "It's for an unknown plan");
    }

    const active = await activate(
      provider,
      remote,
      signupId,
      { kind: product.kind, items: product.items },
      saved,
    );
    if (!active) throw alreadySubscribed();
    return active;
  }

  /**
   * Copies the gateway's current state into our database. Always asks the
   * gateway, so late or repeated webhooks can't save something out of date.
   * Null if there's nothing to keep: the gateway doesn't know it, it isn't one
   * of ours, or it was a duplicate and has been stopped.
   */
  async function syncSubscription(
    provider: string,
    providerSubscriptionId: string,
  ): Promise<Subscription | null> {
    const [remote, saved] = await Promise.all([
      gatewayFor(provider).getSubscription(providerSubscriptionId),
      repository.findByProviderId(provider, providerSubscriptionId),
    ]);
    if (!remote) {
      // The gateway drops checkouts nobody finishes.
      if (saved?.status === "pending") await expire(saved);
      return null;
    }

    // Newly paid, perhaps in a browser that closed before telling us.
    const running = remote.status === "active" || remote.status === "past_due";
    if (running && !(saved && isRunning(saved))) {
      const signupId = saved ? saved.signupId : remote.reference;
      const product = saved ?? remote.product;
      if (signupId && product) {
        return activate(
          provider,
          remote,
          signupId,
          { kind: product.kind, items: product.items },
          saved,
        );
      }
    }
    return saved && refresh(saved, remote);
  }

  /**
   * The daily safety net for webhooks that never arrived. Checks subscriptions
   * whose paid period should have been renewed, and closes checkouts nobody
   * finished. One failing doesn't stop the rest.
   */
  async function syncOverdue(limit: number) {
    const at = now();
    const abandonedBefore = new Date(at.getTime() - ABANDONED_AFTER_MS);
    const due = await repository.listDueForSync({
      now: at,
      pendingSince: abandonedBefore,
      limit,
    });

    let failed = 0;
    for (let i = 0; i < due.length; i += SYNC_CONCURRENCY) {
      const batch = due.slice(i, i + SYNC_CONCURRENCY);
      const results = await Promise.allSettled(
        batch.map(async (s) => {
          const synced = await syncSubscription(
            s.provider,
            s.providerSubscriptionId,
          );
          // Still not approved after all this time. Approving it later still
          // works: that brings it back.
          if (synced?.status === "pending") await expire(synced);
        }),
      );
      results.forEach((result, n) => {
        if (result.status === "fulfilled") return;
        failed++;
        console.error(`Syncing subscription ${batch[n].id}:`, result.reason);
      });
    }
    return { checked: due.length, failed };
  }

  const cancelOne = async (s: Subscription, reason: string | null) => {
    // Never approved, so there's no billing to stop.
    if (s.status === "pending") return expire(s);

    const gateway = gatewayFor(s.provider);
    // Read first: the paid-until date is gone once it's cancelled.
    const remote = await gateway.getSubscription(s.providerSubscriptionId);
    if (!remote) {
      throw new BillingError("not_found", "The gateway has no such subscription");
    }
    const inReview = await paymentInReview(s);
    await gateway.cancelSubscription(
      s.providerSubscriptionId,
      reason ?? "Cancelled by the customer",
    );
    const cancelledAt = s.cancelledAt ?? now().toISOString();
    return repository.update(s.id, {
      ...changesFrom(remote, s),
      status: "cancelled",
      nextBillingTime: null,
      cancelledAt,
      cancelReason: reason,
      // See cancelledInReview.
      ...(inReview && { paidUntil: cancelledAt }),
    });
  };

  /**
   * Cancels the customer's subscriptions by our IDs. Cancelling the plan takes
   * everything with it, since the rest runs on top. One failing doesn't stop
   * the others, and repeating it only retries what's left.
   */
  async function cancelSubscriptions(input: {
    signupId: string;
    ids: string[];
    reason: string | null;
  }): Promise<CancelResult> {
    const { signupId, ids, reason } = input;
    const owned = await repository.listBySignup(signupId);
    const chosen = owned.filter((s) => ids.includes(s.id));
    if (chosen.length !== new Set(ids).size) {
      throw new BillingError("not_found", "Not one of this customer's");
    }

    const targets = (
      chosen.some((s) => s.kind === "plan") ? owned : chosen
    ).filter((s) => isRunning(s) || s.status === "pending");

    const results = await Promise.allSettled(
      targets.map((s) => cancelOne(s, reason)),
    );
    const outcome: CancelResult = { cancelled: [], failed: [] };
    results.forEach((result, i) => {
      if (result.status === "fulfilled") {
        outcome.cancelled.push(result.value);
      } else {
        console.error(`Cancelling subscription ${targets[i].id}:`, result.reason);
        outcome.failed.push(targets[i]);
      }
    });
    return outcome;
  }

  /**
   * The customer has fixed their payment method and wants the failed payment
   * taken now.
   */
  async function payOverdue(input: {
    signupId: string;
    id: string;
  }): Promise<Subscription> {
    const subscription = (await repository.listBySignup(input.signupId)).find(
      (s) => s.id === input.id,
    );
    if (!subscription) {
      throw new BillingError("not_found", "Not one of this customer's");
    }
    if (!isRunning(subscription)) {
      throw new BillingError("nothing_due", `It's ${subscription.status}`);
    }
    const { provider, providerSubscriptionId } = subscription;
    await gatewayFor(provider).payOverdue(providerSubscriptionId);
    return (
      (await syncSubscription(provider, providerSubscriptionId)) ?? subscription
    );
  }

  const runningPlan = async (signupId: string) => {
    const plan = (await repository.listBySignup(signupId)).find(
      (s) => s.kind === "plan" && isRunning(s),
    );
    if (!plan) throw new BillingError("not_found", "No running plan");
    return plan;
  };

  /**
   * Starts moving the customer to another plan. Returns the gateway's page
   * where they approve it; the new price starts with the next payment.
   */
  async function startPlanChange(input: {
    signupId: string;
    plan: string;
    returnUrl: string;
    cancelUrl: string;
  }): Promise<string> {
    const { signupId, plan, returnUrl, cancelUrl } = input;
    const current = await runningPlan(signupId);
    const gateway = gatewayFor(current.provider);
    const remote = await gateway.getSubscription(
      current.providerSubscriptionId,
    );
    if (remote?.status !== "active") {
      throw new BillingError("plan_not_active", `It's ${remote?.status}`);
    }
    const product: Product = { kind: "plan", items: [plan] };
    if (sameItems(remote.product ?? current, product)) {
      throw new BillingError("already_on_plan", plan);
    }
    return gateway.changeProduct({
      id: remote.id,
      product,
      // One that never had free days doesn't get them by switching.
      freeTrial: remote.freeTrial,
      returnUrl,
      cancelUrl,
    });
  }

  /** The customer's running plan, fresh from the gateway. */
  async function refreshPlan(signupId: string): Promise<Subscription | null> {
    const { provider, providerSubscriptionId } = await runningPlan(signupId);
    return syncSubscription(provider, providerSubscriptionId);
  }

  /** What's shown on Billing and invoices. The gateway keeps its own copy. */
  async function updateCustomerDetails(input: {
    signupId: string;
    id: string;
    /** Only the fields given change. */
    details: Partial<EditableDetails>;
  }): Promise<void> {
    const owned = await repository.listBySignup(input.signupId);
    if (!owned.some((s) => s.id === input.id)) {
      throw new BillingError("not_found", "Not one of this customer's");
    }
    await repository.update(input.id, input.details);
  }

  /** What the customer has or had, newest first. Unfinished checkouts are left out. */
  async function listSubscriptions(signupId: string): Promise<Subscription[]> {
    const all = await repository.listBySignup(signupId);
    return all.filter((s) => s.status !== "pending" && s.status !== "expired");
  }

  return {
    listSubscriptions,
    listRunningPlans: repository.listRunningPlans,
    canHaveFreeTrial,
    startCheckout,
    confirmCheckout,
    payOverdue,
    startPlanChange,
    refreshPlan,
    updateCustomerDetails,
    syncSubscription,
    syncOverdue,
    cancelSubscriptions,
  };
}

export type BillingService = ReturnType<typeof createBillingService>;
