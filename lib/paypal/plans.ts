type Slug = "grow" | "scale";

export const PAYPAL_PLAN_IDS: Record<Slug, string> = {
  grow: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_GROW as string,
  scale: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_SCALE as string,
};

/**
 * The same plans without the free trial, for every Instagram account after
 * the first: the customer already had their trial, so an added account is
 * charged on the day it's added. Same PayPal product as the plans above, so
 * plan switches work between them.
 */
export const PAYPAL_NO_TRIAL_PLAN_IDS: Record<Slug, string> = {
  grow: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_GROW_NO_TRIAL as string,
  scale: process.env.NEXT_PUBLIC_PAYPAL_PLAN_ID_SCALE_NO_TRIAL as string,
};

// Strips a trailing ";" (or any stray whitespace) if one sneaks into the
// env value — .trim() alone does NOT do this, ";" isn't whitespace.
const clean = (v: string | undefined) => v?.replace(/[;\s]+$/, "") ?? "";

export const getPaypalPlanId = (slug: Slug) => {
  const id = clean(PAYPAL_PLAN_IDS[slug]);
  if (!id) {
    throw new Error(`Missing PayPal plan id for "${slug}" — check .env.local`);
  }
  return id;
};

/** The no-trial plan id for an added account, or null if it isn't set up. */
export const noTrialPlanId = (slug: Slug): string | null =>
  clean(PAYPAL_NO_TRIAL_PLAN_IDS[slug]) || null;

/** True once both no-trial plans are configured. */
export const noTrialPlansReady = () =>
  Boolean(noTrialPlanId("grow") && noTrialPlanId("scale"));

/** Which of our plans a PayPal plan id is (trial or not), or null. */
export const slugForPlanId = (id?: string | null): Slug | null => {
  if (!id) return null;
  for (const slug of ["grow", "scale"] as const) {
    if (id === clean(PAYPAL_PLAN_IDS[slug])) return slug;
    if (id === clean(PAYPAL_NO_TRIAL_PLAN_IDS[slug])) return slug;
  }
  return null;
};

/** True when a PayPal plan id is one of the no-trial plans. */
export const isNoTrialPlanId = (id?: string | null) =>
  Boolean(
    id && (id === noTrialPlanId("grow") || id === noTrialPlanId("scale")),
  );
