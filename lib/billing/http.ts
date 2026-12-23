import { NextResponse } from "next/server";
import { BillingError, type BillingErrorCode } from "./errors";

const RESPONSES: Record<BillingErrorCode, { status: number; message: string }> = {
  already_handled: {
    status: 409,
    message: "This refund has already been decided on. Refresh to see it.",
  },
  already_on_plan: { status: 409, message: "You're already on this plan." },
  already_subscribed: {
    status: 409,
    message: "You already have this subscription, so you weren't signed up twice.",
  },
  nothing_due: {
    status: 409,
    message: "There's nothing to pay right now. Refresh the page to see the latest.",
  },
  offer_changed: {
    status: 409,
    message: "The price for this account is different from what's shown. Please refresh the page to see it before you subscribe.",
  },
  payment_declined: {
    status: 402,
    message: "PayPal couldn't take the payment. Please update your payment method in PayPal, then try again.",
  },
  not_approved: {
    status: 409,
    message: "PayPal hasn't confirmed this subscription yet. Please try again in a moment.",
  },
  not_found: { status: 404, message: "Subscription not found." },
  not_owner: {
    status: 403,
    message: "This subscription belongs to another signup. Please contact support.",
  },
  not_refundable: {
    status: 409,
    message: "There's no payment to refund. Refunds are for the last payment of a cancelled subscription.",
  },
  plan_not_active: {
    status: 409,
    message: "Only an active plan can be changed.",
  },
  refund_refused: {
    status: 422,
    message: "PayPal refused this refund, so no money was sent. See the details on the request.",
  },
  unknown_product: { status: 400, message: "This isn't available right now." },
  unknown_provider: { status: 400, message: "Unknown payment provider." },
};

/** Turns a billing rule's "no", or anything unexpected, into a response. */
export function billingErrorResponse(error: unknown, fallback: string) {
  if (error instanceof BillingError) {
    const { status, message } = RESPONSES[error.code];
    return NextResponse.json({ code: error.code, message }, { status });
  }
  console.error("billing:", error);
  return NextResponse.json({ message: fallback }, { status: 502 });
}
