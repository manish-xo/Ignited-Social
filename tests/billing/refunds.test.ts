import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { hasAccess } from "@/lib/billing/access";
import { BillingError } from "@/lib/billing/errors";
import type { GatewayPayment } from "@/lib/billing/gateway";
import { createRefundService, refundablePayment } from "@/lib/billing/refunds";
import { createBillingService } from "@/lib/billing/service";
import { fakeGateway, fakeRefundStore, fakeRepository } from "./fakes";

let paypal: ReturnType<typeof fakeGateway>;
let store: ReturnType<typeof fakeRefundStore>;
let refunds: ReturnType<typeof createRefundService>;
let subscriptionId: string;
let subscriptions: ReturnType<typeof fakeRepository>;
const NOW = new Date("2026-12-23T12:00:00.000Z");

const payment = (id: string, paidAt: string, status: GatewayPayment["status"] = "paid"): GatewayPayment => ({
  id, status, paidAt, amount: 97, currency: "USD",
});

/** A customer who paid twice and then cancelled. */
beforeEach(async () => {
  paypal = fakeGateway();
  store = fakeRefundStore();
  subscriptions = fakeRepository();
  const { repository } = subscriptions;
  const billing = createBillingService({ gateways: [paypal.gateway], defaultProvider: "paypal", repository });
  refunds = createRefundService({ gateways: [paypal.gateway], repository, store: store.store, now: () => NOW });

  const s = await billing.startCheckout({
    signupId: "s1",
    product: { kind: "plan", items: ["grow"] },
    freeTrial: true,
    returnUrl: "https://example.com/payment",
    customer: { email: null, fullName: null, country: null, postalCode: null, addressLine1: null, addressLine2: null, city: null, state: null, instagramUsername: null },
  });
  paypal.approve(s.providerSubscriptionId);
  await billing.confirmCheckout({ signupId: "s1", provider: "paypal", providerSubscriptionId: s.providerSubscriptionId });
  paypal.payments.set(s.providerSubscriptionId, [payment("P2", "2026-12-08"), payment("P1", "2026-11-08")]);
  await billing.cancelSubscriptions({ signupId: "s1", ids: [s.id], reason: null });
  subscriptionId = s.id;
});

const ask = (signupId = "s1") => refunds.request({ signupId, subscriptionId, reason: "No results" });
const approve = (id = "r1", adminId = "admin") => refunds.approve({ id, adminId, note: null });
const reject = (id = "r1") => refunds.reject({ id, adminId: "admin", note: "Used for a month" });

test("cancelling refunds nothing, and asking moves no money", async () => {
  assert.equal(store.rows.length, 0);
  const r = await ask();
  assert.equal(r.status, "requested");
  assert.equal(r.paymentId, "P2");
  assert.equal(r.amount, 97);
  assert.equal(paypal.refundCalls.length, 0);
});

test("asking twice makes one request", async () => {
  await ask();
  assert.equal((await ask()).id, "r1");
  assert.equal(store.rows.length, 1);
});

test("nobody can ask for someone else's payment", async () => {
  await assert.rejects(ask("s2"), { code: "not_found" });
});

test("only the latest payment of a cancelled subscription can be refunded", () => {
  const paid = [payment("P1", "2026-11-08"), payment("P2", "2026-12-08")];
  assert.equal(refundablePayment({ status: "cancelled" }, paid)?.id, "P2");
  assert.equal(refundablePayment({ status: "active" }, paid), null);
  assert.equal(refundablePayment({ status: "cancelled" }, []), null, "cancelled in the trial");
  // A failed later charge doesn't hide the one that was paid.
  assert.equal(refundablePayment({ status: "cancelled" }, [...paid, payment("P3", "2026-12-20", "failed")])?.id, "P2");
  // Once the latest is refunded, the one before it isn't up next.
  assert.equal(refundablePayment({ status: "cancelled" }, [paid[0], payment("P2", "2026-12-08", "refunded")]), null);
});

test("an admin's approval sends the money back and records who did it", async () => {
  await ask();
  const r = await approve();
  assert.equal(r.status, "completed");
  assert.equal(r.refundId, "refund-P2");
  assert.equal(r.reviewedBy, "admin");
  assert.deepEqual(paypal.refundCalls, [{ paymentId: "P2", amount: 97 }]);
});

test("access ends the moment it's refunded, and not before", async () => {
  const plan = () => subscriptions.rows[0];
  assert.equal(hasAccess(plan(), NOW), true, "cancelled, but paid for");
  await ask();
  assert.equal(hasAccess(plan(), NOW), true, "only asked");
  await approve();
  assert.equal(hasAccess(plan(), NOW), false);
});

test("a rejected or refused refund leaves access as it was", async () => {
  await ask();
  paypal.nextRefund.error = new BillingError("refund_refused", "no");
  await assert.rejects(approve());
  await reject();
  assert.equal(hasAccess(subscriptions.rows[0], NOW), true);
});

test("a finished refund can't be approved or rejected again", async () => {
  await ask();
  await approve();
  await assert.rejects(approve(), { code: "already_handled" });
  await assert.rejects(reject(), { code: "already_handled" });
  assert.equal(paypal.refundCalls.length, 1);
});

test("a rejected request sends nothing and stays rejected", async () => {
  await ask();
  const r = await reject();
  assert.equal(r.status, "rejected");
  assert.equal(r.note, "Used for a month");
  await assert.rejects(approve(), { code: "already_handled" });
  assert.equal((await ask()).status, "rejected");
  assert.equal(paypal.refundCalls.length, 0);
});

test("no answer from PayPal: can't be rejected, and approving again finishes it", async () => {
  await ask();
  paypal.nextRefund.error = new Error("timeout");
  await assert.rejects(approve(), /timeout/);
  assert.equal(store.rows[0].status, "processing");
  assert.match(store.rows[0].lastError ?? "", /timeout/);
  await assert.rejects(reject(), { code: "already_handled" });
  const r = await approve();
  assert.equal(r.status, "completed");
  assert.equal(r.lastError, null);
});

test("PayPal refusing marks it failed, and it can be retried or rejected", async () => {
  await ask();
  paypal.nextRefund.error = new BillingError("refund_refused", "REFUND_TIME_LIMIT_EXCEEDED");
  await assert.rejects(approve(), { code: "refund_refused" });
  assert.equal(store.rows[0].status, "failed");
  assert.equal((await reject()).status, "rejected");
});

test("two admins approving at once both see it done", async () => {
  await ask();
  const both = await Promise.all([approve("r1", "a"), approve("r1", "b")]);
  assert.deepEqual(both.map((r) => r.status), ["completed", "completed"]);
  assert.equal(store.rows[0].status, "completed");
});
