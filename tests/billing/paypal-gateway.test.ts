import assert from "node:assert/strict";
import { test } from "node:test";

// The catalog reads plan IDs when it loads, so set them first.
process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_GROW = "P-GROW; ";
process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_GROW_NO_TRIAL = "P-GROW-NOW";
process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_ADDONS_BUNDLE = "P-BUNDLE";
const { createPayPalGateway } = await import("@/lib/paypal/gateway");
const { paymentProblem } = await import("@/lib/paypal/payment-problem");
const { PayPalApiError } = await import("@/lib/paypal/client");

type Call = { path: string; init?: RequestInit };

/** Answers each PayPal request in turn; an Error is thrown. */
function gatewayAnswering(...answers: unknown[]) {
  const calls: Call[] = [];
  const gateway = createPayPalGateway(async (path, init) => {
    calls.push({ path, init });
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { gateway, calls };
}

const invalid = () =>
  new PayPalApiError(
    422,
    '{"name":"UNPROCESSABLE_ENTITY","details":[{"issue":"SUBSCRIPTION_STATUS_INVALID"}]}',
  );

test("creates with our plan ID and signup ID", async () => {
  const { gateway, calls } = gatewayAnswering({ id: "I-1", status: "APPROVAL_PENDING", plan_id: "P-GROW", custom_id: "s1" });
  const sub = await gateway.createSubscription({ product: { kind: "plan", items: ["grow"] }, reference: "s1", freeTrial: true, returnUrl: "https://example.com/payment" });
  assert.deepEqual(JSON.parse(calls[0].init?.body as string), {
    plan_id: "P-GROW",
    custom_id: "s1",
    application_context: {
      return_url: "https://example.com/payment",
      cancel_url: "https://example.com/payment",
      shipping_preference: "NO_SHIPPING",
      user_action: "SUBSCRIBE_NOW",
    },
  });
  assert.equal(sub.status, "pending");
  assert.deepEqual(sub.product, { kind: "plan", items: ["grow"] });
});

test("both add-ons use the bundle, in any order", async () => {
  const { gateway, calls } = gatewayAnswering({ id: "I-1", status: "APPROVAL_PENDING", plan_id: "P-BUNDLE" });
  await gateway.createSubscription({ product: { kind: "addon", items: ["dm-new-followers", "targeted-comments"] }, reference: "s1", freeTrial: false, returnUrl: "https://example.com/payment" });
  assert.equal(JSON.parse(calls[0].init?.body as string).plan_id, "P-BUNDLE");
});

test("refuses a product with no plan", async () => {
  const { gateway } = gatewayAnswering();
  await assert.rejects(gateway.createSubscription({ product: { kind: "plan", items: ["scale"] }, reference: "s1", freeTrial: true, returnUrl: "https://example.com/payment" }), { code: "unknown_product" });
});

test("reads the regular price, not the first-month one", async () => {
  const cycle = (tenure_type: string, value: string) => ({ tenure_type, pricing_scheme: { fixed_price: { value, currency_code: "USD" } } });
  const { gateway } = gatewayAnswering({ id: "I-1", status: "SUSPENDED", plan_id: "P-OLD", plan: { billing_cycles: [cycle("TRIAL", "129.0"), cycle("REGULAR", "199.0")] } });
  const sub = await gateway.getSubscription("I-1");
  assert.equal(sub?.amount, 199);
  assert.equal(sub?.status, "past_due");
  assert.equal(sub?.product, null);
});

test("a missing subscription is null; other errors are thrown", async () => {
  const { gateway } = gatewayAnswering(new PayPalApiError(404, "{}"), new PayPalApiError(400, '{"details":[{"issue":"INVALID_PARAMETER_SYNTAX"}]}'), new PayPalApiError(500, "<html>"));
  assert.equal(await gateway.getSubscription("I-1"), null);
  assert.equal(await gateway.getSubscription("nonsense"), null);
  await assert.rejects(gateway.getSubscription("I-1"), { status: 500, issue: null });
});

test("cancelling twice is fine, but not when PayPal refuses for another reason", async () => {
  const done = gatewayAnswering(invalid(), { id: "I-1", status: "CANCELLED", plan_id: "P-GROW" });
  await done.gateway.cancelSubscription("I-1", "x");
  const refused = gatewayAnswering(invalid(), { id: "I-1", status: "ACTIVE", plan_id: "P-GROW" });
  await assert.rejects(refused.gateway.cancelSubscription("I-1", "x"), { issue: "SUBSCRIPTION_STATUS_INVALID" });
});

test("shortens a long reason to PayPal's limit", async () => {
  const { gateway, calls } = gatewayAnswering(null);
  await gateway.cancelSubscription("I-1", "x".repeat(500));
  assert.equal(JSON.parse(calls[0].init?.body as string).reason.length, 127);
});

test("during the free trial: active, full price known, first charge in 7 days", async () => {
  const { gateway } = gatewayAnswering({
    id: "I-1", status: "ACTIVE", plan_id: "P-GROW",
    billing_info: { next_billing_time: "2026-12-30T10:00:00Z" },
    plan: { billing_cycles: [{ tenure_type: "TRIAL" }, { tenure_type: "REGULAR", pricing_scheme: { fixed_price: { value: "97.0", currency_code: "USD" } } }] },
  });
  const sub = await gateway.getSubscription("I-1");
  assert.equal(sub?.status, "active");
  assert.equal(sub?.amount, 97);
  assert.equal(sub?.lastPaymentAt, null);
  assert.equal(sub?.nextBillingTime, "2026-12-30T10:00:00Z");
});

test("lists payments in our words", async () => {
  const { gateway } = gatewayAnswering({ transactions: [{ id: "T1", status: "COMPLETED", time: "t", amount_with_breakdown: { gross_amount: { value: "97.00", currency_code: "USD" } } }, { id: "T2", status: "DECLINED", time: "t" }] }, {}, new PayPalApiError(404, "{}"), new PayPalApiError(500, ""));
  assert.deepEqual(await gateway.listPayments("I-1", new Date()), [
    { id: "T1", status: "paid", amount: 97, currency: "USD", paidAt: "t" },
    { id: "T2", status: "failed", amount: 0, currency: "USD", paidAt: "t" },
  ]);
  assert.deepEqual(await gateway.listPayments("I-1", new Date()), []);
  assert.deepEqual(await gateway.listPayments("I-1", new Date()), [], "never paid");
  await assert.rejects(gateway.listPayments("I-1", new Date()), { status: 500 });
});

const refund = { paymentId: "T1", amount: 97, currency: "USD", idempotencyKey: "r1" };

test("refunds the full amount, with a key against repeats", async () => {
  const { gateway, calls } = gatewayAnswering({ id: "R1", status: "COMPLETED" });
  assert.equal(await gateway.refundPayment(refund), "R1");
  assert.equal(calls[0].path, "/v2/payments/captures/T1/refund");
  assert.deepEqual(JSON.parse(calls[0].init?.body as string), { amount: { value: "97.00", currency_code: "USD" } });
  assert.equal((calls[0].init?.headers as Record<string, string>)["PayPal-Request-Id"], "r1");
});

test("already refunded counts as done", async () => {
  const { gateway } = gatewayAnswering(new PayPalApiError(422, '{"details":[{"issue":"CAPTURE_FULLY_REFUNDED"}]}'));
  assert.equal(await gateway.refundPayment(refund), null);
});

test("a clear no is 'refused'; no clear answer isn't", async () => {
  const { gateway } = gatewayAnswering(new PayPalApiError(422, '{"details":[{"issue":"REFUND_TIME_LIMIT_EXCEEDED"}]}'), { id: "R1", status: "FAILED" }, new PayPalApiError(500, ""), new Error("timeout"));
  await assert.rejects(gateway.refundPayment(refund), { code: "refund_refused" });
  await assert.rejects(gateway.refundPayment(refund), { code: "refund_refused" });
  await assert.rejects(gateway.refundPayment(refund), { status: 500 });
  await assert.rejects(gateway.refundPayment(refund), /timeout/);
});

test("without a free trial it's another plan for the same product", async () => {
  const { gateway, calls } = gatewayAnswering({ id: "I-1", status: "APPROVAL_PENDING", plan_id: "P-GROW-NOW" });
  const sub = await gateway.createSubscription({ product: { kind: "plan", items: ["grow"] }, reference: "s1", freeTrial: false, returnUrl: "https://example.com/payment" });
  assert.equal(JSON.parse(calls[0].init?.body as string).plan_id, "P-GROW-NOW");
  assert.deepEqual(sub.product, { kind: "plan", items: ["grow"] });
  assert.equal(sub.freeTrial, false);
});

// ── failed payments ──────────────────────────────────────────────────────

const failedAt = { time: "2026-12-10T10:00:00Z", next_payment_retry_time: "2026-12-15T10:00:00Z" };
const paidAt = (time: string) => ({ last_payment: { time } });
const owes = (value: string) => ({ outstanding_balance: { value, currency_code: "USD" } });

test("knows when a payment is failing", () => {
  assert.equal(paymentProblem(undefined), null);
  assert.equal(paymentProblem({ ...paidAt("2026-12-09T10:00:00Z"), ...owes("0.0"), failed_payments_count: 0 }), null);
  // PayPal is still retrying: nothing counted or owed yet.
  assert.deepEqual(
    paymentProblem({ ...paidAt("2026-11-10T10:00:00Z"), ...owes("0.0"), failed_payments_count: 0, last_failed_payment: failedAt }),
    { owed: 0, currency: "USD", retryAt: "2026-12-15T10:00:00Z" },
  );
  // Right after a free trial there's no earlier payment at all.
  assert.ok(paymentProblem({ last_failed_payment: failedAt }));
  assert.equal(paymentProblem({ ...owes("97.0"), failed_payments_count: 1 })?.owed, 97);
  // An old failure that has been made up for.
  assert.equal(paymentProblem({ ...paidAt("2026-12-15T10:00:00Z"), last_failed_payment: failedAt }), null);
});

test("still ACTIVE at PayPal but failing counts as past due", async () => {
  const { gateway } = gatewayAnswering({ id: "I-1", status: "ACTIVE", plan_id: "P-GROW", billing_info: { ...paidAt("2026-11-10T10:00:00Z"), last_failed_payment: failedAt, next_billing_time: "2027-01-10T10:00:00Z" } });
  assert.equal((await gateway.getSubscription("I-1"))?.status, "past_due");
});

const suspended = (value: string) => ({ id: "I-1", status: "SUSPENDED", plan_id: "P-GROW", billing_info: { ...owes(value), last_failed_payment: failedAt } });
const paths = (calls: Call[]) => calls.map((c) => c.path.replace("/v1/billing/subscriptions/I-1", "") || "get");

test("takes exactly what's owed, then restarts it", async () => {
  const { gateway, calls } = gatewayAnswering(suspended("97.0"), { id: "T1", status: "COMPLETED" }, null);
  await gateway.payOverdue("I-1");
  assert.deepEqual(paths(calls), ["get", "/capture", "/activate"]);
  assert.deepEqual(JSON.parse(calls[1].init?.body as string).amount, { value: "97.00", currency_code: "USD" });
});

test("paid before but never restarted: only restarts", async () => {
  const { gateway, calls } = gatewayAnswering(suspended("0.0"), null);
  await gateway.payOverdue("I-1");
  assert.deepEqual(paths(calls), ["get", "/activate"]);
});

test("a declined payment doesn't restart it", async () => {
  for (const answer of [new PayPalApiError(422, "{}"), { status: "DECLINED" }]) {
    const { gateway, calls } = gatewayAnswering(suspended("97.0"), answer);
    await assert.rejects(gateway.payOverdue("I-1"), { code: "payment_declined" });
    assert.equal(calls.length, 2);
  }
});

test("takes nothing if nothing is owed", async () => {
  const active = { id: "I-1", status: "ACTIVE", plan_id: "P-GROW", billing_info: { last_failed_payment: failedAt } };
  // Suspended by us, not by a failed payment.
  const pausedByUs = { id: "I-1", status: "SUSPENDED", plan_id: "P-GROW", billing_info: owes("0.0") };
  for (const sub of [active, pausedByUs]) {
    const { gateway, calls } = gatewayAnswering(sub);
    await assert.rejects(gateway.payOverdue("I-1"), { code: "nothing_due" });
    assert.equal(calls.length, 1);
  }
});

test("a plan change returns PayPal's approval page", async () => {
  const input = { id: "I-1", product: { kind: "plan" as const, items: ["grow"] }, freeTrial: false, returnUrl: "https://example.com/r", cancelUrl: "https://example.com/c" };
  const { gateway, calls } = gatewayAnswering({ links: [{ rel: "self", href: "x" }, { rel: "approve", href: "https://paypal.example/ok" }] }, { links: [] });
  assert.equal(await gateway.changeProduct(input), "https://paypal.example/ok");
  assert.equal(calls[0].path, "/v1/billing/subscriptions/I-1/revise");
  assert.equal(JSON.parse(calls[0].init?.body as string).plan_id, "P-GROW-NOW");
  await assert.rejects(gateway.changeProduct(input), /no approval link/);
});
