export type BillingErrorCode =
  | "already_handled" // someone has already decided on this refund
  | "already_on_plan"
  | "already_subscribed"
  | "nothing_due" // no failed payment to pay
  | "not_approved" // the customer hasn't approved it with the gateway yet
  | "not_found"
  | "not_owner" // it belongs to someone else
  | "not_refundable" // not cancelled, or no payment to give back
  | "offer_changed" // they were shown a free trial they can't have, or not
  | "payment_declined"
  | "plan_not_active" // only an active plan can be changed
  | "refund_refused" // the gateway said no, and no money moved
  | "unknown_product"
  | "unknown_provider";

/** A billing rule said no. Routes turn the code into a status and a message. */
export class BillingError extends Error {
  readonly code: BillingErrorCode;

  constructor(code: BillingErrorCode, message: string) {
    super(message);
    this.name = "BillingError";
    this.code = code;
  }
}
