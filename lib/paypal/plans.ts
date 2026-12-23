type Slug = "grow" | "scale";

// The PayPal plan IDs of the main plans. ./catalog.ts turns them into products
// and is what the rest of the code asks.

export const PAYPAL_PLAN_IDS: Record<Slug, string | undefined> = {
  grow: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_GROW,
  scale: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_SCALE,
};

/**
 * The same plans without the free days: for customers who've had a plan before,
 * and for every Instagram account after the first. They're under the same
 * PayPal product as the plans above, so plan switches work between them.
 */
export const PAYPAL_NO_TRIAL_PLAN_IDS: Record<Slug, string | undefined> = {
  grow: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_GROW_NO_TRIAL,
  scale: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_SCALE_NO_TRIAL,
};
