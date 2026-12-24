// What a subscription is to us, whichever gateway bills it. Mirrors the
// "subscriptions" table.

export type SubscriptionKind = "plan" | "upsell" | "addon";

export type SubscriptionStatus =
  | "pending" // waiting for the customer to approve it
  | "active"
  | "past_due" // the last payment failed; the gateway may still be retrying
  | "cancelled"
  | "expired";

/** What's being bought, e.g. { kind: "plan", items: ["grow"] }. */
export interface Product {
  kind: SubscriptionKind;
  items: string[];
}

/** Billing details given at checkout. */
export interface CustomerDetails {
  email: string | null;
  fullName: string | null;
  country: string | null;
  postalCode: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  /** A state list's value ("CA", "Haryana") or typed text. */
  state: string | null;
  instagramUsername: string | null;
}

/** Dates are ISO strings. */
export interface Subscription extends Product, CustomerDetails {
  id: string;
  signupId: string | null;
  provider: string;
  providerSubscriptionId: string;
  status: SubscriptionStatus;
  /** Regular monthly price; null until read from the gateway. */
  amount: number | null;
  currency: string;
  nextBillingTime: string | null;
  lastPaymentAt: string | null;
  /** End of the trial or paid period; null means not known yet. */
  paidUntil: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NewSubscription = Omit<
  Subscription,
  "id" | "createdAt" | "updatedAt"
>;

/** The parts that change after a subscription is saved. */
export type SubscriptionChanges = Partial<
  Pick<
    Subscription,
    | "items"
    | "status"
    | "amount"
    | "currency"
    | "nextBillingTime"
    | "lastPaymentAt"
    | "paidUntil"
    | "cancelledAt"
    | "cancelReason"
    | "fullName"
    | "country"
    | "postalCode"
    | "addressLine1"
    | "addressLine2"
    | "city"
    | "state"
  >
>;
