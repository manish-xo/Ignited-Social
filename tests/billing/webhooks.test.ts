import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { readPayPalWebhook } from "@/lib/paypal/webhook";
import { createWebhookService } from "@/lib/billing/webhooks";
import { fakeGateway, fakeWebhookStore } from "./fakes";

let store: ReturnType<typeof fakeWebhookStore>;
let changed: string[];
let broken: boolean;
let webhooks: ReturnType<typeof createWebhookService>;
let steps: string[];

beforeEach(() => {
  store = fakeWebhookStore();
  changed = [];
  broken = false;
  steps = [];
  webhooks = createWebhookService({
    gateways: [fakeGateway().gateway],
    store: store.store,
    onSubscriptionChanged: async (_provider, id) => {
      if (broken) throw new Error("database is down");
      changed.push(id);
      return null;
    },
    onStep: ({ step }) => steps.push(step),
  });
});

const send = (id: string, rawBody: string, provider = "paypal") =>
  webhooks.receive(provider, {
    headers: new Headers({ "event-id": id }),
    rawBody,
  });

test("acts on an event once, however often it's sent", async () => {
  assert.equal((await send("E1", "I-1")).status, "processed");
  assert.equal((await send("E1", "I-1")).status, "duplicate");
  assert.deepEqual(changed, ["I-1"]);
});

test("a forged event is refused and not saved", async () => {
  assert.equal((await send("E1", "forged")).status, "invalid");
  assert.equal(store.events.size, 0);
});

test("a failure is thrown, so it's sent again, and then works", async () => {
  broken = true;
  await assert.rejects(send("E1", "I-1"), /database is down/);
  assert.equal(store.events.get("paypal:E1")?.status, "failed");
  broken = false;
  assert.equal((await send("E1", "I-1")).status, "processed");
  assert.equal(store.events.get("paypal:E1")?.attempts, 2);
});

test("every step is reported, for the logs", async () => {
  await send("E1", "I-1");
  await send("E1", "I-1");
  await send("E2", "forged");
  broken = true;
  await assert.rejects(send("E3", "I-1"));
  assert.deepEqual(steps, [
    ...["received", "verified", "processed"],
    ...["received", "verified", "duplicate"],
    ...["received", "rejected"],
    ...["received", "verified", "failed"],
  ]);
});

test("the daily job retries failed ones", async () => {
  broken = true;
  await assert.rejects(send("E1", "I-1"));
  broken = false;
  assert.deepEqual(await webhooks.retryUnfinished(10), { retried: 1, failed: 0 });
  assert.deepEqual(await webhooks.retryUnfinished(10), { retried: 0, failed: 0 });
});

test("an event about something else is just kept", async () => {
  assert.equal((await send("E1", "")).status, "processed");
  assert.deepEqual(changed, []);
});

test("refuses an unknown gateway", async () => {
  await assert.rejects(send("E1", "I-1", "nope"), { code: "unknown_provider" });
});

// ── PayPal's own format ──────────────────────────────────────────────────

const headers = new Headers({
  "paypal-auth-algo": "SHA256withRSA",
  "paypal-cert-url": "https://api.paypal.com/cert",
  "paypal-transmission-id": "t1",
  "paypal-transmission-sig": "sig",
  "paypal-transmission-time": "2026-12-23T00:00:00Z",
});

const readPayPal = async (rawBody: string, status = "SUCCESS", h = headers) => {
  process.env.PAYPAL_WEBHOOK_ID = "WH1";
  const sent: string[] = [];
  const event = await readPayPalWebhook({ headers: h, rawBody }, async (_path, init) => {
    sent.push(init?.body as string);
    return { verification_status: status };
  });
  return { event, sent };
};

test("PayPal gets the event back character for character", async () => {
  const raw = '{ "id":"E1",  "event_type":"BILLING.SUBSCRIPTION.CANCELLED", "resource":{"id":"I-1","amount":1.0} }';
  const { event, sent } = await readPayPal(raw);
  assert.ok(sent[0].endsWith(`,"webhook_event":${raw}}`));
  assert.equal(JSON.parse(sent[0]).webhook_id, "WH1");
  assert.equal(JSON.parse(sent[0]).transmission_sig, "sig");
  assert.equal(event?.subscriptionId, "I-1");
});

test("a payment event points at its subscription, not the payment", async () => {
  const { event } = await readPayPal('{"id":"E1","event_type":"PAYMENT.SALE.COMPLETED","resource":{"id":"SALE1","billing_agreement_id":"I-1"}}');
  assert.equal(event?.subscriptionId, "I-1");
});

test("a bad signature is refused", async () => {
  const { event } = await readPayPal('{"id":"E1","event_type":"X"}', "FAILURE");
  assert.equal(event, null);
});

test("junk is refused without asking PayPal", async () => {
  for (const [raw, h] of [["not json", headers], ["null", headers], ["{}", headers], ['{"id":"E1","event_type":"X"}', new Headers()]] as const) {
    const { event, sent } = await readPayPal(raw, "SUCCESS", h);
    assert.equal(event, null);
    assert.equal(sent.length, 0);
  }
});
