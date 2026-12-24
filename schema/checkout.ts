import { z } from "zod";

const text = (max: number) => z.string().trim().max(max).optional();

/** Starting a subscription. Who it's for comes from the checkout cookie. */
export const startCheckoutSchema = z.object({
  kind: z.enum(["plan", "upsell", "addon"]),
  items: z.array(z.string().min(1).max(64)).min(1).max(10),
  fullName: text(200),
  country: text(2),
  postalCode: text(20),
  addressLine1: text(200),
  addressLine2: text(200),
  city: text(120),
  state: text(120),
  /** Whether the page promised free days. Refused if that's not what they get. */
  freeTrial: z.boolean().optional(),
});

/** Confirming it once the customer has approved it. */
export const confirmCheckoutSchema = z.object({
  provider: z.string().min(1).max(32),
  subscriptionId: z.string().min(1).max(64),
});
