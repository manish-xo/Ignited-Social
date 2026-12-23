import type { WebhookEvent } from "./gateway";
import type { Subscription } from "./types";

/** What happened to a webhook, as it happens. */
export type WebhookStep =
  | { step: "received"; provider: string }
  | { step: "rejected"; provider: string }
  | { step: "verified"; event: WebhookEvent }
  | { step: "duplicate"; eventId: string }
  | {
      step: "processed";
      eventId: string;
      ms: number;
      /** How it is now. Null if the event isn't about one we keep. */
      subscription: Subscription | null;
    }
  | { step: "failed"; eventId: string; ms: number; error: unknown };

const day = (iso: string | null) => iso?.slice(0, 10) ?? "not known";

const describe = (s: Subscription | null) =>
  s
    ? `${s.kind} ${s.items.join(", ")} is ${s.status} | paid until ${day(s.paidUntil)} | next payment ${day(s.nextBillingTime)}`
    : "no subscription of ours to update";

/**
 * Prints each step to the server console. Leaves out names, emails and the
 * event itself, since hosts keep these logs. Nothing from an event is printed
 * until its signature is checked.
 */
export function logWebhookStep(step: WebhookStep) {
  switch (step.step) {
    case "received":
      return console.log(`[webhook] >> ${step.provider}: received, checking signature`);
    case "rejected":
      return console.warn(`[webhook] XX ${step.provider}: REJECTED, signature isn't genuine`);
    case "verified": {
      const { id, type, subscriptionId, amount } = step.event;
      return console.log(
        [
          `[webhook] OK ${id}: ${type}`,
          `subscription ${subscriptionId ?? "none"}`,
          ...(amount ? [`amount ${amount}`] : []),
        ].join(" | "),
      );
    }
    case "duplicate":
      return console.log(`[webhook] == ${step.eventId}: already handled, skipped`);
    case "processed":
      return console.log(
        `[webhook] OK ${step.eventId}: DONE in ${step.ms}ms | ${describe(step.subscription)}`,
      );
    case "failed":
      return console.error(
        `[webhook] XX ${step.eventId}: FAILED after ${step.ms}ms, will be tried again |`,
        step.error,
      );
  }
}
