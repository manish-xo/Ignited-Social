import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { hasAccess } from "@/lib/billing/access";
import type { GatewayPayment } from "@/lib/billing/gateway";
import { createRefundService, refundablePayment } from "@/lib/billing/refunds";
import { createBillingService } from "@/lib/billing/service";
import { fakeGateway, fakeRefundStore, fakeRepository } from "./fakes";

const NOW = new Date("2026-12-23T12:00:00.000Z");
const NEXT_MONTH = "2027-01-23T10:00:00.000Z";
const PAID_AT = "2026-12-23T10:00:00.000Z";

let paypal: ReturnType<typeof fakeGateway>;
let store: ReturnType<typeof fakeRefundStore>;
let rows: ReturnType<typeof fakeRepository>["rows"];
let billing: ReturnType<typeof createBillingService>;
let refunds: ReturnType<typeof createRefundService>;
let id: string;
let providerId: string;

const payment = (status: GatewayPayment["status"], paidAt = PAID_AT, paymentId = "P1"): GatewayPayment => ({
  id: paymentId, status, paidAt, amount: 97, currency: "USD",
});
const paymentIs = (...payments: GatewayPayment[]) => paypal.payments.set(providerId, payments);
/** What a webhook does. */
const webhook = async () => {
  const s = await billing.syncSubscription("paypal", providerId);
  return s && refunds.flagCancelledInReview(s);
};
const cancel = () => billing.cancelSubscriptions({ signupId: "s1", ids: [id], reason: "Changed my mind" });
const access = () => hasAccess(rows[0], NOW);

/** A customer charged today whose payment PayPal is reviewing. */
beforeEach(async () => {
  paypal = fakeGateway();
  store = fakeRefundStore();
  const fake = fakeRepository();
  rows = fake.rows;
  const shared = { gateways: [paypal.gateway], repository: fake.repository, now: () => NOW };
  billing = createBillingService({ ...shared, defaultProvider: "paypal" });
  refunds = createRefundService({ ...shared, store: store.store });
  const s = await billing.startCheckout({
    signupId: "s1",
    product: { kind: "plan", items: ["grow"] },
    freeTrial: true,
    returnUrl: "https://example.com/payment",
    customer: { email: null, fullName: null, country: null, postalCode: null, addressLine1: null, addressLine2: null, city: null, state: null, instagramUsername: null },
  });
  id = s.id;
  providerId = s.providerSubscriptionId;
  paypal.approve(providerId, { nextBillingTime: NEXT_MONTH, lastPaymentAt: PAID_AT });
  await billing.confirmCheckout({ signupId: "s1", provider: "paypal", providerSubscriptionId: providerId });
  paymentIs(payment("pending"));
});

test("under review: nothing to refund, not even the month before", () => {
  const before = payment("paid", "2026-11-23T10:00:00.000Z", "P0");
  assert.equal(refundablePayment({ status: "cancelled" }, [before, payment("pending")]), null);
  assert.equal(refundablePayment({ status: "cancelled" }, [before, payment("paid")])?.id, "P1");
});

test("a review that passes while they're still subscribed flags nothing", async () => {
  paymentIs(payment("paid"));
  assert.equal(await webhook(), null);
  assert.equal(rows[0].paidUntil, NEXT_MONTH);
  assert.equal(access(), true);
});

test("cancelled under review: saved, billing stopped, access ends", async () => {
  await cancel();
  assert.deepEqual(paypal.cancelCalls, [providerId]);
  assert.equal(rows[0].status, "cancelled");
  assert.equal(rows[0].cancelReason, "Changed my mind");
  assert.equal(access(), false);
  assert.equal(await webhook(), null, "nothing to decide on yet");
  await assert.rejects(refunds.request({ signupId: "s1", subscriptionId: id, reason: "x" }), { code: "not_refundable" });
});

test("...then the payment completes: an admin gets it once, and no money moves", async () => {
  await cancel();
  paymentIs(payment("paid"));
  assert.equal((await webhook())?.status, "requested");
  await webhook();
  assert.equal(store.rows.length, 1);
  assert.equal(store.rows[0].paymentId, "P1");
  assert.equal(paypal.refundCalls.length, 0, "never automatic");
  assert.equal(access(), false);
});

test("...approving refunds it", async () => {
  await cancel();
  paymentIs(payment("paid"));
  await webhook();
  await refunds.approve({ id: "r1", adminId: "admin", note: null });
  assert.deepEqual(paypal.refundCalls, [{ paymentId: "P1", amount: 97 }]);
  assert.equal(access(), false);
});

test("...rejecting keeps the money, so they get the month they paid for", async () => {
  await cancel();
  paymentIs(payment("paid"));
  await webhook();
  await refunds.reject({ id: "r1", adminId: "admin", note: "Work had started" });
  assert.equal(rows[0].paidUntil, NEXT_MONTH);
  assert.equal(access(), true);
  await webhook();
  assert.equal(store.rows[0].status, "rejected", "a later webhook doesn't reopen it");
});

test("...rejecting without an answer from PayPal can be done again", async () => {
  await cancel();
  paymentIs(payment("paid"));
  await webhook();
  paypal.payments.delete(providerId);
  const reject = () => refunds.reject({ id: "r1", adminId: "admin", note: "no" });
  await assert.rejects(reject());
  assert.equal(store.rows[0].status, "requested");
  paymentIs(payment("paid"));
  assert.equal((await reject()).status, "rejected");
  assert.equal(access(), true);
});

test("...or the payment is denied: nothing to refund, not even the month before", async () => {
  await cancel();
  paymentIs(payment("failed"), payment("paid", "2026-11-23T10:00:00.000Z", "P0"));
  assert.equal(await webhook(), null);
  assert.equal(store.rows.length, 0);
  assert.equal(access(), false);
});

test("cancelled on PayPal's own site under review counts the same", async () => {
  paypal.set(providerId, { status: "cancelled", nextBillingTime: null });
  await webhook();
  assert.equal(access(), false);
  paymentIs(payment("paid"));
  assert.equal((await webhook())?.status, "requested");
});

test("cancelling a confirmed payment keeps access and flags nothing", async () => {
  paymentIs(payment("paid"));
  await cancel();
  assert.equal(rows[0].paidUntil, NEXT_MONTH);
  assert.equal(access(), true);
  assert.equal(await webhook(), null);
});

test("if PayPal can't say how the payment is doing, nothing is cancelled halfway", async () => {
  paypal.gateway.listPayments = async () => { throw new Error("timeout"); };
  const { failed } = await cancel();
  assert.equal(failed.length, 1);
  assert.deepEqual(paypal.cancelCalls, []);
  assert.equal(rows[0].status, "active");
});
