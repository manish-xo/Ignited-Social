export interface PlanFeature {
  text: string;
  note?: string;
}

export interface BothPlans {
  slug: "grow" | "scale";
  name: string;
  price: number;
  /** The earlier monthly price: shown struck through and used for the "Save %" badge. */
  originalPrice?: number;
  features: PlanFeature[];
  /** The team member introduced under the plan. Not a customer review. */
  teamMember: TeamMember;
}

export interface TeamMember {
  name: string;
  /** Instagram username and follower count, shown under the name. */
  detail: string;
  /** Path under /public. */
  photo: string;
  /** A plain introduction in our own words (not a quote from him). */
  intro: string;
}

// Abhay is on the Ignited team, so he's introduced as a team member:
// no star rating and no quote marks, which would read as a customer review.
const ABHAY: TeamMember = {
  name: "Abhay",
  detail: "@oye.abhay · 74.7k followers",
  photo: "/abay.jpg",
  intro:
    "“3 months in and our account has already gained 1,100 organic followers. I think that's pretty impressive!”",
};

/** Free days before the first charge. Must match the PayPal plans' TRIAL cycle. */
export const TRIAL_DAYS = 7;

export const BothPlan: Record<string, BothPlans> = {
  grow: {
    slug: "grow",
    name: "Grow",
    price: 97,
    originalPrice: 199,
    features: [
      { text: "Consistent, organic follower growth" },
      { text: "Estimated 150–500+ followers per month" },
      { text: "A dedicated Brand Manager" },
      { text: "Core audience targeting" },
      { text: "Tailored content plan" },
    ],
    teamMember: ABHAY,
  },

  scale: {
    slug: "scale",
    name: "Scale",
    price: 147,
    originalPrice: 299,
    features: [
      { text: "Accelerated, higher-volume growth" },
      { text: "Estimated 250–800 followers per month" },
      { text: "Dedicated Senior Brand Manager" },
      { text: "Advanced audience targeting" },
      { text: "Tailored content plan and weekly reviews" },
      {
        text: "A review of your offer, landing page and path to purchase",
      },
    ],
    teamMember: ABHAY,
  },
};

/**
 * Grow and Scale side by side (dashboard Billing). Written from the plan
 * features above: keep the two in step. true = included, null = not included.
 */
export const PLAN_COMPARISON: {
  label: string;
  grow: string | null;
  scale: string | true;
}[] = [
  {
    label: "Growth pace",
    grow: "Consistent, organic",
    scale: "Accelerated, higher volume",
  },
  {
    label: "Estimated new followers",
    grow: "150–500+ / month",
    scale: "250–800 / month",
  },
  { label: "Brand Manager", grow: "Dedicated", scale: "Dedicated Senior" },
  { label: "Audience targeting", grow: "Core", scale: "Advanced" },
  {
    label: "Content plan and reviews",
    grow: "Tailored content plan",
    scale: "Tailored plan, weekly reviews",
  },
  {
    label: "Offer, landing page and path to purchase review",
    grow: null,
    scale: true,
  },
];

/** Whole-number percentage saved against the original price (0 if none). */
export function savingsPercent(plan: BothPlans): number {
  if (!plan.originalPrice || plan.originalPrice <= plan.price) return 0;
  return Math.round(
    ((plan.originalPrice - plan.price) / plan.originalPrice) * 100,
  );
}

export function getPlan(slug?: string): BothPlans {
  const normalizedSlug = slug?.toLowerCase();

  if (normalizedSlug === "grow" || normalizedSlug === "scale") {
    return BothPlan[normalizedSlug];
  }
  // if (slug && BothPlan[slug]) return BothPlan[slug];
  return BothPlan.grow; // sensible default if no/invalid plan param
}
