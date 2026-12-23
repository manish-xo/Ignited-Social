import assert from "node:assert/strict";
import { test } from "node:test";
import type { Subscription } from "@/lib/billing/types";
import { afterPurchase } from "@/lib/flow/checkout";
import type { FlowState } from "@/lib/flow/session";

const flow: FlowState = {
  stage: "signed_up",
  signupId: "s1",
  email: "a@example.com",
  username: "a",
  plan: "grow",
  checkout: { provider: "paypal", id: "I-1" },
};
const bought = { kind: "plan", items: ["scale"], providerSubscriptionId: "I-1" } as Subscription;

test("buying a plan moves on, with the plan really bought", () => {
  const next = afterPurchase(flow, bought);
  assert.notEqual(next.stage, "signed_up");
  assert.equal(next.plan, "scale");
  assert.equal(next.subscriptionId, "I-1");
  assert.equal(next.checkout, undefined);
});

test("confirming again later doesn't move anyone back", () => {
  const later: FlowState = { ...flow, stage: "account_created" };
  assert.equal(afterPurchase(later, bought), later);
});
