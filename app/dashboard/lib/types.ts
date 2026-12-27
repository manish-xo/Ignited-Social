export interface GrowthStats {
  totalGrowth: number | null; // null renders as "—", matches "not enough data yet"
  // null until the first Instagram snapshot is fetched
  followers: number | null;
  following: number | null;
  posts: number | null;
}

/** The follower count at the end of one day. */
export interface DailyPoint {
  /** Midnight UTC, in milliseconds */
  day: number;
  followers: number;
}

/** One of the customer's Instagram accounts, for the account switcher. */
export interface AccountSummary {
  /** Signup id */
  id: string;
  username: string;
  profilePicUrl: string | null;
  planName: string | null;
  /** Paid for, onboarding not finished yet */
  needsSetup: boolean;
}

/** Shared by both tabs; read once in the dashboard layout. */
export interface DashboardShellData {
  accounts: AccountSummary[];
  /** The account being shown (signup id) */
  activeAccountId: string | null;
  instagramUsername: string | null;
  profilePicUrl: string | null;
  planName: string | null;
  /** Main PayPal subscription status, e.g. "ACTIVE"; null if none found */
  subscriptionStatus: string | null;
  /** When the first Instagram snapshot was taken; null before there is one */
  trackingSince: string | null;
  /** Followers gained since the day before; null when it can't be worked out */
  todayGain: number | null;
}

export interface GrowthManager {
  name: string;
  avatarInitial: string;
  /** When the customer finished onboarding (ISO); null if unknown */
  managingSince: string | null;
}

export interface TargetingStrategy {
  targetAudience: string | null;
  niche: string | null;
  maxFollowing: string | null;
  targetGender: string | null;
  locationAccuracy: string | null;
  goals: string[];
  locations: string[];
  inspirationalProfiles: string[];
  hashtags: string[];
  languages: string[];
  additionalInfo: string | null;
}

export interface GrowthPageData {
  growthStats: GrowthStats;
  /** When the counts were read from Instagram (ISO), null if never */
  statsUpdatedAt: string | null;
  /** First snapshot (ISO) — "growth since" date */
  trackingSince: string | null;
  /** Followers gained since the day before; null when it can't be worked out */
  todayGain: number | null;
  /** One point per day with a snapshot; empty before the first one */
  daily: DailyPoint[];
  /** Today's date as midnight UTC, so server and browser agree on it */
  today: number;
  growthManager: GrowthManager;
  /** The customer's last feedback about their Brand Manager, if any */
  managerComment: string | null;
  targeting: TargetingStrategy;
  /** The saved onboarding answers the customer can edit */
  editableAnswers: Record<string, unknown>;
}

export interface SubscriptionLine {
  id: string;
  name: string;
  kind: "plan" | "upsell" | "addon";
  monthlyPrice: number;
  status: string; // PayPal status: ACTIVE, APPROVAL_PENDING, SUSPENDED, CANCELLED…
  nextBillingDate: string | null; // ISO
  startedAt: string | null; // ISO
  /** Start of the period the customer has paid for (last payment, or signup). */
  periodStart: string | null; // ISO
  /** End of that paid period: the next charge, or when access ends once cancelled. */
  paidUntil: string | null; // ISO
  /** Set while a payment has failed and hasn't been made up for. */
  problem?: {
    /** What we can charge now; 0 while PayPal is still retrying by itself. */
    owed: number;
    currency: string;
    retryAt: string | null; // ISO
    /** When the dashboard closes if it stays unpaid. Main plan only. */
    accessUntil: string | null; // ISO
  };
  /** Nothing charged yet, i.e. the free trial, also once it's cancelled. */
  inTrial: boolean;
  /** What became of the newest payment, if there is one. */
  lastPayment?: "paid" | "pending" | "failed" | "refunded";
}

export interface Payment {
  id: string;
  description: string;
  status:
    | "paid"
    | "failed"
    | "pending" // PayPal is still reviewing it
    | "refunded"
    // What's happening with the refund they asked for.
    | "requested"
    | "processing"
    | "rejected";
  date: string; // ISO
  amount: number;
  currency: string;
  /** Set if they can ask for this payment back. */
  refundableSubscriptionId?: string;
  /** Our answer to their refund request. */
  refundNote?: string | null;
}

export interface BillingDetails {
  name: string | null;
  email: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
}

export interface OfferCard {
  slug: string;
  name: string;
  monthlyPrice: number;
  description: string;
}

/** A paid payment with its receipt number, downloadable as a PDF. */
export interface Invoice {
  /** PayPal transaction id */
  id: string;
  /** "INV-0001", counted per Instagram account from its first payment */
  number: string;
  description: string;
  date: string; // ISO
  amount: number;
  currency: string;
}

/** One of the customer's Instagram accounts and its plan (Subscription tab). */
export interface AccountPlan {
  /** Signup id */
  id: string;
  username: string;
  profilePicUrl: string | null;
  /** The account the Billing page is showing. */
  current: boolean;
  /** Paid for, onboarding not finished yet. */
  needsSetup: boolean;
  /** "Scale"; null when it has never had a plan. */
  planName: string | null;
  /** PayPal-style status (ACTIVE…); null without a plan. */
  status: string | null;
  monthlyPrice: number | null;
  currency: string;
  /** The next charge, or once cancelled the day access ends. */
  nextDate: string | null;
  /** Nothing charged yet: the next charge is the first one. */
  inTrial: boolean;
  /** Running extras on this account, e.g. "Targeted Comments". */
  extras: string[];
}

export interface BillingPageData {
  /** Every Instagram account on this login, the one shown first. */
  accounts: AccountPlan[];
  plan: {
    slug: "grow" | "scale";
    name: string;
    price: number;
    features: string[];
  } | null;
  /** Plans can be switched only while the main subscription is active. */
  canChangePlan: boolean;
  /** Cancelled, and signing up again would be accepted. */
  canRestart: boolean;
  subscriptions: SubscriptionLine[];
  monthlyTotal: number;
  nextBillingDate: string | null;
  billing: BillingDetails;
  payments: Payment[];
  invoices: Invoice[];
  /** false when PayPal couldn't be reached; the page says so */
  paypalReachable: boolean;
  /** Where the customer manages / cancels PayPal payments */
  paypalManageUrl: string;
  offers: OfferCard[];
  /** When this data was loaded (ms). Pages use it as "now" so renders stay pure. */
  asOf: number;
}
