import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { hasAccess } from "@/lib/billing/access";
import { BillingError } from "@/lib/billing/errors";
import { createBillingService } from "@/lib/billing/service";
import type { CustomerDetails, Product, Subscription } from "@/lib/billing/types";
import { fakeGateway, fakeRepository } from "./fakes";

const NOW = new Date("2026-12-22T12:00:00.000Z");
const GROW: Product = { kind: "plan", items: ["grow"] };
const SCALE: Product = { kind: "plan", items: ["scale"] };
const COMMENTS: Product = { kind: "addon", items: ["targeted-comments"] };
const DMS: Product = { kind: "addon", items: ["dm-new-followers"] };
const customer: CustomerDetails = {
  email: "a@example.com",
  fullName: "A",
  country: "US",
  postalCode: null, addressLine1: null, addressLine2: null, city: null, state: null,
  instagramUsername: "a",
};

let paypal: ReturnType<typeof fakeGateway>;
let store: ReturnType<typeof fakeRepository>;
let billing: ReturnType<typeof createBillingService>;

beforeEach(() => {
  paypal = fakeGateway();
  store = fakeRepository();
  billing = createBillingService({
    gateways: [paypal.gateway],
    defaultProvider: "paypal",
    repository: store.repository,
    now: () => NOW,
  });
});

const start = (
  product = GROW,
  signupId = "s1",
  freeTrial = product.kind === "plan",
  who = customer,
) => billing.startCheckout({ signupId, product, customer: who, freeTrial, returnUrl: "https://example.com/payment" });
const confirm = (providerSubscriptionId: string, signupId = "s1") =>
  billing.confirmCheckout({
    signupId,
    provider: "paypal",
    providerSubscriptionId,
  });
const subscribe = async (product = GROW) => {
  const { providerSubscriptionId } = await start(product);
  paypal.approve(providerSubscriptionId);
  return confirm(providerSubscriptionId);
};
const code = (expected: string) => (error: { code?: string }) =>
  error.code === expected;

describe("startCheckout", () => {
  test("saves a pending subscription with the customer's details", async () => {
    const s = await start();
    assert.equal(s.status, "pending");
    assert.equal(s.email, "a@example.com");
    assert.equal(paypal.subscriptions.get(s.providerSubscriptionId)?.reference, "s1");
  });

  test("starting again returns the same one", async () => {
    const first = await start();
    assert.equal((await start()).id, first.id);
    assert.equal(paypal.subscriptions.size, 1);
  });

  test("starting again keeps the details they changed in the meantime", async () => {
    const first = await start();
    const moved = { ...customer, fullName: "A B", addressLine1: "1 Main St", city: "Austin", state: "TX", postalCode: "78701" };
    const again = await start(GROW, "s1", true, moved);
    assert.equal(again.id, first.id);
    assert.equal(again.fullName, "A B");
    assert.equal(again.addressLine1, "1 Main St");
    assert.equal((await store.repository.findById(first.id))?.state, "TX");
  });

  test("a checkout from before a price change isn't reused", async () => {
    const old = await start();
    // Its plan is no longer one we sell.
    paypal.set(old.providerSubscriptionId, { product: null });
    const fresh = await start();
    assert.notEqual(fresh.providerSubscriptionId, old.providerSubscriptionId);
    assert.deepEqual(store.rows.map((r) => r.status), ["expired", "pending"]);
  });

  test("two tabs at once get the same one", async () => {
    const [a, b] = await Promise.all([start(), start()]);
    assert.equal(a.providerSubscriptionId, b.providerSubscriptionId);
    assert.equal(store.rows.length, 1);
  });

  test("two tabs buying different plans end with one open checkout", async () => {
    const [a, b] = await Promise.all([start(GROW), start(SCALE)]);
    assert.deepEqual([a.items, b.items], [["grow"], ["scale"]]);
    assert.equal(store.rows.filter((r) => r.status === "pending").length, 1);
  });

  test("refuses a second plan, even a different one", async () => {
    await subscribe(GROW);
    await assert.rejects(start(SCALE), code("already_subscribed"));
  });

  test("refuses if the open checkout was approved in another tab", async () => {
    const s = await start();
    paypal.approve(s.providerSubscriptionId);
    await assert.rejects(start(), code("already_subscribed"));
    assert.equal(store.rows[0].status, "active");
  });

  test("changing plan before paying gives up on the old checkout", async () => {
    await start(GROW);
    const scale = await start(SCALE);
    assert.deepEqual(scale.items, ["scale"]);
    assert.deepEqual(store.rows.map((r) => r.status), ["expired", "pending"]);
  });

  test("replaces a checkout the gateway has dropped", async () => {
    const s = await start();
    paypal.subscriptions.delete(s.providerSubscriptionId);
    assert.notEqual((await start()).id, s.id);
    assert.deepEqual(store.rows.map((r) => r.status), ["expired", "pending"]);
  });

  test("allows different add-ons, not the same one twice", async () => {
    await subscribe(COMMENTS);
    await subscribe(DMS);
    await assert.rejects(start(COMMENTS), code("already_subscribed"));
  });

  test("can subscribe again after cancelling", async () => {
    const s = await subscribe();
    await billing.cancelSubscriptions({ signupId: "s1", ids: [s.id], reason: null });
    // No second free trial, so this one is charged today.
    const { providerSubscriptionId } = await start(GROW, "s1", false);
    paypal.approve(providerSubscriptionId);
    assert.equal((await confirm(providerSubscriptionId)).status, "active");
  });
});

describe("confirmCheckout", () => {
  test("activates it, and repeating is harmless", async () => {
    const s = await subscribe();
    assert.equal(s.status, "active");
    assert.equal(s.paidUntil, "2027-01-22T10:00:00.000Z");
    assert.equal((await confirm(s.providerSubscriptionId)).id, s.id);
    assert.equal(store.rows.length, 1);
  });

  test("refuses before approval", async () => {
    const s = await start();
    await assert.rejects(confirm(s.providerSubscriptionId), code("not_approved"));
  });

  test("refuses someone else's subscription", async () => {
    const s = await subscribe();
    await assert.rejects(confirm(s.providerSubscriptionId, "s2"), code("not_owner"));
    assert.equal(store.rows[0].signupId, "s1");
  });

  test("refuses one that doesn't exist", async () => {
    await assert.rejects(confirm("nope"), code("not_found"));
  });

  test("stops an old checkout approved after another plan", async () => {
    const old = await start(GROW);
    await subscribe(SCALE);
    paypal.approve(old.providerSubscriptionId);
    await assert.rejects(confirm(old.providerSubscriptionId), code("already_subscribed"));
    assert.deepEqual(paypal.cancelCalls, [old.providerSubscriptionId]);
  });

  test("approving an older checkout drops the newer unpaid one", async () => {
    const old = await start(GROW);
    await start(SCALE);
    paypal.approve(old.providerSubscriptionId);
    assert.equal((await confirm(old.providerSubscriptionId)).status, "active");
    assert.deepEqual(store.rows.map((r) => r.status), ["active", "expired"]);
  });

  test("of two unsaved ones confirmed at once, keeps one and stops the other", async () => {
    const make = () =>
      paypal.gateway.createSubscription({ product: GROW, reference: "s1", freeTrial: true, returnUrl: "https://example.com/payment" });
    const [a, b] = [await make(), await make()];
    paypal.approve(a.id);
    paypal.approve(b.id);
    const results = await Promise.allSettled([confirm(a.id), confirm(b.id)]);
    assert.deepEqual(results.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
    assert.equal(paypal.cancelCalls.length, 1);
    assert.notEqual(paypal.cancelCalls[0], store.rows[0].providerSubscriptionId);
  });
});

describe("free trial", () => {
  const cancelled = async () => {
    const s = await subscribe();
    await billing.cancelSubscriptions({ signupId: "s1", ids: [s.id], reason: null });
  };

  test("once per customer: coming back starts without one", async () => {
    await cancelled();
    await assert.rejects(start(), code("offer_changed"));
    const again = await start(SCALE, "s1", false);
    assert.equal(paypal.subscriptions.get(again.providerSubscriptionId)?.freeTrial, false);
  });

  test("a new signup with the same email or Instagram doesn't get another", async () => {
    await cancelled();
    const sameEmail = { ...customer, instagramUsername: "other" };
    const sameHandle = { ...customer, email: "other@example.com" };
    const neither = { ...customer, email: "other@example.com", instagramUsername: "other" };
    await assert.rejects(start(GROW, "s2", true, sameEmail), code("offer_changed"));
    await assert.rejects(start(GROW, "s2", true, sameHandle), code("offer_changed"));
    assert.equal((await start(GROW, "s2", true, neither)).status, "pending");
  });

  test("a checkout that was never finished doesn't use it up", async () => {
    await start(GROW);
    await start(SCALE);
    assert.equal((await start(GROW)).status, "pending");
  });

  test("a new customer isn't charged today by mistake either", async () => {
    await assert.rejects(start(GROW, "s1", false), code("offer_changed"));
  });
});

describe("failed payments", () => {
  const failing = async () => {
    const s = await subscribe();
    paypal.set(s.providerSubscriptionId, { status: "past_due" });
    await billing.syncSubscription("paypal", s.providerSubscriptionId);
    return s;
  };

  test("paying what's owed makes it active again", async () => {
    const s = await failing();
    const paid = await billing.payOverdue({ signupId: "s1", id: s.id });
    assert.equal(paid.status, "active");
    assert.deepEqual(paypal.overdueCalls, [s.providerSubscriptionId]);
  });

  test("a declined payment changes nothing", async () => {
    const s = await failing();
    paypal.nextRefund.error = new BillingError("payment_declined", "no");
    await assert.rejects(billing.payOverdue({ signupId: "s1", id: s.id }), code("payment_declined"));
    assert.equal(store.rows[0].status, "past_due");
  });

  test("not for someone else's or a cancelled one", async () => {
    const s = await failing();
    await assert.rejects(billing.payOverdue({ signupId: "s2", id: s.id }), code("not_found"));
    await billing.cancelSubscriptions({ signupId: "s1", ids: [s.id], reason: null });
    await assert.rejects(billing.payOverdue({ signupId: "s1", id: s.id }), code("nothing_due"));
    assert.equal(paypal.overdueCalls.length, 0);
  });

  test("a first payment that fails still lets them make their account", async () => {
    const { providerSubscriptionId } = await start();
    paypal.approve(providerSubscriptionId, { status: "past_due" });
    assert.equal((await confirm(providerSubscriptionId)).status, "past_due");
  });
});

describe("syncSubscription", () => {
  test("saves a paid one the browser never reported", async () => {
    const remote = await paypal.gateway.createSubscription({ product: GROW, reference: "s1", freeTrial: true, returnUrl: "https://example.com/payment" });
    paypal.approve(remote.id);
    const s = await billing.syncSubscription("paypal", remote.id);
    assert.equal(s?.signupId, "s1");
    assert.equal(s?.email, "payer@example.com");
  });

  test("stops a second paid plan reported only by the gateway", async () => {
    await subscribe();
    const second = await paypal.gateway.createSubscription({ product: SCALE, reference: "s1", freeTrial: true, returnUrl: "https://example.com/payment" });
    paypal.approve(second.id);
    assert.equal(await billing.syncSubscription("paypal", second.id), null);
    assert.deepEqual(paypal.cancelCalls, [second.id]);
    assert.equal(store.rows.length, 1);
  });

  test("a renewal moves the paid-until date", async () => {
    const s = await subscribe();
    paypal.approve(s.providerSubscriptionId, { nextBillingTime: "2027-02-22T10:00:00.000Z" });
    const synced = await billing.syncSubscription("paypal", s.providerSubscriptionId);
    assert.equal(synced?.paidUntil, "2027-02-22T10:00:00.000Z");
  });

  test("a failed payment doesn't extend it", async () => {
    const s = await subscribe();
    paypal.set(s.providerSubscriptionId, { status: "past_due", nextBillingTime: "2027-02-22T10:00:00.000Z" });
    const synced = await billing.syncSubscription("paypal", s.providerSubscriptionId);
    assert.equal(synced?.status, "past_due");
    assert.equal(synced?.paidUntil, "2027-01-22T10:00:00.000Z");
  });

  test("cancelled at the gateway with no known end: a month from the last payment", async () => {
    const s = await start();
    paypal.set(s.providerSubscriptionId, { status: "cancelled", lastPaymentAt: "2027-01-31T10:00:00.000Z" });
    const synced = await billing.syncSubscription("paypal", s.providerSubscriptionId);
    assert.equal(synced?.paidUntil, "2027-02-28T10:00:00.000Z");
    assert.equal(synced?.cancelledAt, NOW.toISOString());
  });

  test("doesn't reopen a checkout we gave up on", async () => {
    const old = await start(GROW);
    await start(SCALE);
    const synced = await billing.syncSubscription("paypal", old.providerSubscriptionId);
    assert.equal(synced?.status, "expired");
  });

  test("ignores one that isn't ours", async () => {
    assert.equal(await billing.syncSubscription("paypal", "nope"), null);
  });
});

describe("syncOverdue", () => {
  test("picks up a renewal and a cancellation no webhook reported", async () => {
    const plan = await subscribe();
    const addon = await subscribe(COMMENTS);
    store.rows.forEach((r) => (r.paidUntil = "2026-12-20T00:00:00.000Z"));
    paypal.set(addon.providerSubscriptionId, { status: "cancelled", nextBillingTime: null });
    assert.deepEqual(await billing.syncOverdue(10), { checked: 2, failed: 0 });
    assert.equal(store.rows[0].paidUntil, "2027-01-22T10:00:00.000Z");
    assert.equal(store.rows[0].id, plan.id);
    assert.equal(store.rows[1].status, "cancelled");
  });

  test("leaves paid-up ones and fresh checkouts alone", async () => {
    await subscribe();
    await start(COMMENTS);
    assert.equal((await billing.syncOverdue(10)).checked, 0);
  });

  test("closes an old unfinished checkout, which can still be approved", async () => {
    const s = await start();
    store.rows[0].createdAt = "2026-12-10T00:00:00.000Z";
    await billing.syncOverdue(10);
    assert.equal(store.rows[0].status, "expired");
    paypal.approve(s.providerSubscriptionId);
    assert.equal((await confirm(s.providerSubscriptionId)).status, "active");
  });

  test("closes a checkout the gateway has dropped", async () => {
    const s = await start();
    paypal.subscriptions.delete(s.providerSubscriptionId);
    assert.equal(await billing.syncSubscription("paypal", s.providerSubscriptionId), null);
    assert.equal(store.rows[0].status, "expired");
  });
});

describe("cancelSubscriptions", () => {
  const cancel = (ids: string[], signupId = "s1") =>
    billing.cancelSubscriptions({ signupId, ids, reason: "too busy" });

  test("keeps the end of the trial, and the reason", async () => {
    const s = await start();
    paypal.approve(s.providerSubscriptionId, { nextBillingTime: "2026-12-29T10:00:00.000Z" });
    await confirm(s.providerSubscriptionId);
    const { cancelled } = await cancel([s.id]);
    assert.equal(cancelled[0].status, "cancelled");
    assert.equal(cancelled[0].paidUntil, "2026-12-29T10:00:00.000Z");
    assert.equal(cancelled[0].cancelReason, "too busy");
  });

  test("the plan takes its add-ons with it", async () => {
    const plan = await subscribe();
    await subscribe(COMMENTS);
    assert.equal((await cancel([plan.id])).cancelled.length, 2);
  });

  test("an add-on goes alone", async () => {
    await subscribe();
    const addon = await subscribe(COMMENTS);
    await cancel([addon.id]);
    assert.deepEqual(store.rows.map((r) => r.status), ["active", "cancelled"]);
  });

  test("repeating it does nothing more", async () => {
    const s = await subscribe();
    await cancel([s.id]);
    assert.deepEqual(await cancel([s.id]), { cancelled: [], failed: [] });
    assert.equal(paypal.cancelCalls.length, 1);
  });

  test("one failing doesn't stop the others", async (t) => {
    t.mock.method(console, "error", () => {});
    const plan = await subscribe();
    const addon = await subscribe(COMMENTS);
    paypal.failCancelFor.add(addon.providerSubscriptionId);
    const result = await cancel([plan.id]);
    assert.deepEqual(result.cancelled.map((s) => s.id), [plan.id]);
    assert.deepEqual(result.failed.map((s) => s.id), [addon.id]);
    assert.equal(store.rows[1].status, "active");
  });

  test("refuses someone else's", async () => {
    const s = await subscribe();
    await assert.rejects(cancel([s.id], "s2"), code("not_found"));
    assert.equal(paypal.cancelCalls.length, 0);
  });
});

test("unfinished checkouts aren't listed as subscriptions", async () => {
  await start(GROW);
  assert.deepEqual(await billing.listSubscriptions("s1"), []);
  await subscribe(SCALE);
  const listed = await billing.listSubscriptions("s1");
  assert.deepEqual(listed.map((s) => s.items), [["scale"]]);
});

test("switching gateways: old customers stay on the old one", async () => {
  const old = await subscribe();
  const other = fakeGateway("stripe");
  const switched = createBillingService({
    gateways: [paypal.gateway, other.gateway],
    defaultProvider: "stripe",
    repository: store.repository,
    now: () => NOW,
  });
  const fresh = await switched.startCheckout({ signupId: "s2", product: GROW, customer: { ...customer, email: "b@example.com", instagramUsername: "b" }, freeTrial: true, returnUrl: "https://example.com/payment" });
  assert.equal(fresh.provider, "stripe");
  await switched.cancelSubscriptions({ signupId: "s1", ids: [old.id], reason: null });
  assert.deepEqual(paypal.cancelCalls, [old.providerSubscriptionId]);
});

test("access lasts until the paid period ends", () => {
  const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000).toISOString();
  const access = (status: Subscription["status"], paidUntil: string | null, lastPaymentAt: string | null = day(-40)) =>
    hasAccess({ status, paidUntil, lastPaymentAt }, NOW);

  assert.equal(access("active", day(-1)), true);
  assert.equal(access("cancelled", day(1)), true);
  assert.equal(access("cancelled", day(-1)), false);
  assert.equal(access("cancelled", null), true, "unknown isn't unpaid");
  assert.equal(access("pending", null), false);
  assert.equal(access("expired", null, null), false);
  // A paying customer keeps it while PayPal retries for 10 days.
  assert.equal(access("past_due", day(-9)), true);
  assert.equal(access("past_due", day(-11)), false);
  // Someone whose trial ended unpaid doesn't.
  assert.equal(access("past_due", day(1), null), true);
  assert.equal(access("past_due", day(-1), null), false);
  assert.equal(access("past_due", null, null), false);
});

describe("an extra Instagram account", () => {
  test("never gets a free trial, even with an email we don't know", async () => {
    const s = await billing.startCheckout({
      signupId: "s2",
      product: GROW,
      customer: { ...customer, email: "new@example.com", instagramUsername: "b" },
      freeTrial: false,
      existingCustomer: true,
      returnUrl: "https://example.com/dashboard/billing",
    });
    assert.equal(paypal.subscriptions.get(s.providerSubscriptionId)?.freeTrial, false);
  });

  test("has its own plan next to the first one", async () => {
    const first = await subscribe();
    const second = await start(SCALE, "s2", false, { ...customer, instagramUsername: "b" });
    paypal.approve(second.providerSubscriptionId);
    await confirm(second.providerSubscriptionId, "s2");
    assert.deepEqual(paypal.cancelCalls, []);
    assert.equal((await billing.listSubscriptions("s1"))[0].id, first.id);
    assert.equal((await billing.listSubscriptions("s2"))[0].items[0], "scale");
  });
});

describe("changing plan", () => {
  const change = (plan: string, signupId = "s1") =>
    billing.startPlanChange({
      signupId,
      plan,
      returnUrl: "https://example.com/return",
      cancelUrl: "https://example.com/cancel",
    });

  test("only asks for approval; the plan changes once the gateway says so", async () => {
    const s = await subscribe();
    const url = await change("scale");
    assert.match(url, /approve/);
    assert.deepEqual((await billing.refreshPlan("s1"))?.items, ["grow"]);

    paypal.set(s.providerSubscriptionId, { product: SCALE, amount: 147 });
    const changed = await billing.refreshPlan("s1");
    assert.deepEqual(changed?.items, ["scale"]);
    assert.equal(changed?.amount, 147);
  });

  test("one without a free trial stays without", async () => {
    const s = await subscribe();
    paypal.set(s.providerSubscriptionId, { freeTrial: false });
    await change("scale");
    assert.equal(paypal.changeCalls[0].freeTrial, false);
  });

  test("a plan we no longer sell keeps what was bought", async () => {
    const s = await subscribe();
    paypal.set(s.providerSubscriptionId, { product: null });
    assert.deepEqual((await billing.refreshPlan("s1"))?.items, ["grow"]);
  });

  test("refuses the same plan, an unpaid one and no plan", async () => {
    await assert.rejects(change("scale"), code("not_found"));
    const s = await subscribe();
    await assert.rejects(change("grow"), code("already_on_plan"));
    paypal.set(s.providerSubscriptionId, { status: "past_due" });
    await assert.rejects(change("scale"), code("plan_not_active"));
    assert.deepEqual(paypal.changeCalls, []);
  });
});

test("billing details can only be changed on your own subscription", async () => {
  const s = await subscribe();
  const details = { fullName: "B", country: "GB", postalCode: null };
  await assert.rejects(
    billing.updateCustomerDetails({ signupId: "s2", id: s.id, details }),
    code("not_found"),
  );
  await billing.updateCustomerDetails({ signupId: "s1", id: s.id, details });
  assert.equal(store.rows[0].fullName, "B");
  assert.equal(store.rows[0].email, "a@example.com");
});
