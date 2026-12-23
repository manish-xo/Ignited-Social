import type { SubscriptionStatus } from "@/lib/billing/types";

// The dashboard's components name statuses the way PayPal does.
const DISPLAY: Record<SubscriptionStatus, string> = {
  pending: "APPROVAL_PENDING",
  active: "ACTIVE",
  past_due: "SUSPENDED",
  cancelled: "CANCELLED",
  expired: "EXPIRED",
};

export const displayStatus = (status: SubscriptionStatus) => DISPLAY[status];
