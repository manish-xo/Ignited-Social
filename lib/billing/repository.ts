import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewSubscription, Subscription, SubscriptionChanges } from "./types";

export interface PlanOwner {
  signupId: string;
  email: string | null;
  instagramUsername: string | null;
}

/** Where subscriptions are kept. The billing rules only know this interface. */
export interface SubscriptionRepository {
  findById(id: string): Promise<Subscription | null>;
  findByProviderId(provider: string, id: string): Promise<Subscription | null>;
  /** Newest first. */
  listBySignup(signupId: string): Promise<Subscription[]>;
  /** Main plans still billing any of these signups, or this email. */
  listRunningPlans(owner: {
    signupIds: string[];
    email: string;
  }): Promise<Subscription[]>;
  /**
   * Whether this signup, email or Instagram account has ever had a main plan,
   * running or not. Checkouts that were never finished don't count.
   */
  hasHadPlan(owner: PlanOwner): Promise<boolean>;
  /**
   * Saves a new subscription. If the database already has it, or already has
   * the customer's one allowed plan, nothing is saved and that one is returned.
   */
  insert(
    subscription: NewSubscription,
  ): Promise<{ subscription: Subscription; created: boolean }>;
  update(id: string, changes: SubscriptionChanges): Promise<Subscription>;
  /**
   * The ones the daily check should look at again, least recently changed first:
   * running ones past their paid-until date (or without one), and checkouts
   * started before `pendingSince` that were never finished.
   */
  listDueForSync(input: {
    now: Date;
    pendingSince: Date;
    limit: number;
  }): Promise<Subscription[]>;
}

const TABLE = "subscriptions";
const UNIQUE_VIOLATION = "23505";

const COLUMNS = {
  id: "id",
  signupId: "signup_id",
  provider: "provider",
  providerSubscriptionId: "provider_subscription_id",
  kind: "kind",
  items: "items",
  status: "status",
  amount: "amount",
  currency: "currency",
  nextBillingTime: "next_billing_time",
  lastPaymentAt: "last_payment_at",
  paidUntil: "paid_until",
  cancelledAt: "cancelled_at",
  cancelReason: "cancel_reason",
  email: "email",
  fullName: "full_name",
  country: "country",
  postalCode: "postal_code",
  addressLine1: "address_line1",
  addressLine2: "address_line2",
  city: "city",
  state: "state",
  instagramUsername: "instagram_username",
  createdAt: "created_at",
  updatedAt: "updated_at",
} as const satisfies Record<keyof Subscription, string>;

const FIELDS = Object.keys(COLUMNS) as (keyof Subscription)[];
const SELECT = Object.values(COLUMNS).join(", ");

const fromRow = (row: Record<string, unknown>) =>
  Object.fromEntries(
    FIELDS.map((field) => [field, row[COLUMNS[field]]]),
  ) as unknown as Subscription;

/** Only the fields given, so an update leaves the others alone. */
const toRow = (values: Partial<Subscription>) =>
  Object.fromEntries(
    FIELDS.filter((field) => values[field] !== undefined).map((field) => [
      COLUMNS[field],
      values[field],
    ]),
  );

const failed = (action: string, error: { message: string }) =>
  new Error(`Couldn't ${action}: ${error.message}`, { cause: error });

export function createSupabaseRepository(
  db: SupabaseClient,
): SubscriptionRepository {
  const table = () => db.from(TABLE);

  const findByProviderId = async (provider: string, id: string) => {
    const { data, error } = await table()
      .select(SELECT)
      .eq(COLUMNS.provider, provider)
      .eq(COLUMNS.providerSubscriptionId, id)
      .maybeSingle<Record<string, unknown>>();
    if (error) throw failed("load the subscription", error);
    return data && fromRow(data);
  };

  const findById = async (id: string) => {
    const { data, error } = await table()
      .select(SELECT)
      .eq(COLUMNS.id, id)
      .maybeSingle<Record<string, unknown>>();
    if (error) throw failed("load the subscription", error);
    return data && fromRow(data);
  };

  const listBySignup = async (signupId: string) => {
    const { data, error } = await table()
      .select(SELECT)
      .eq(COLUMNS.signupId, signupId)
      .order(COLUMNS.createdAt, { ascending: false })
      .returns<Record<string, unknown>[]>();
    if (error) throw failed("load the customer's subscriptions", error);
    return data.map(fromRow);
  };

  const runningPlans = () =>
    table()
      .select(SELECT)
      .eq(COLUMNS.kind, "plan")
      .in(COLUMNS.status, ["active", "past_due"]);

  return {
    findById,
    findByProviderId,
    listBySignup,

    async listRunningPlans({ signupIds, email }) {
      // Two queries, not one "or": that would put the email inside a filter
      // string, where a "," or ")" in it changes the filter.
      const results = await Promise.all([
        runningPlans()
          .in(COLUMNS.signupId, signupIds)
          .returns<Record<string, unknown>[]>(),
        runningPlans()
          .eq(COLUMNS.email, email.toLowerCase())
          .returns<Record<string, unknown>[]>(),
      ]);
      const plans = new Map<string, Subscription>();
      for (const { data, error } of results) {
        if (error) throw failed("look for a running plan", error);
        for (const plan of data.map(fromRow)) plans.set(plan.id, plan);
      }
      return [...plans.values()];
    },

    async hasHadPlan({ signupId, email, instagramUsername }) {
      const plans = () =>
        table()
          .select("id")
          .eq(COLUMNS.kind, "plan")
          .in(COLUMNS.status, ["active", "past_due", "cancelled"])
          .limit(1);
      const results = await Promise.all([
        plans().eq(COLUMNS.signupId, signupId),
        ...(email ? [plans().eq(COLUMNS.email, email.toLowerCase())] : []),
        ...(instagramUsername
          ? [
              // Handles ignore case; "_" and "%" must only match themselves.
              plans().ilike(
                COLUMNS.instagramUsername,
                instagramUsername.replace(/[\\%_]/g, "\\$&"),
              ),
            ]
          : []),
      ]);
      for (const { error } of results) {
        if (error) throw failed("look for an earlier plan", error);
      }
      return results.some(({ data }) => data?.length);
    },

    async insert(subscription) {
      const { data, error } = await table()
        .insert(toRow(subscription))
        .select(SELECT)
        .single<Record<string, unknown>>();
      if (!error) return { subscription: fromRow(data), created: true };
      if (error.code !== UNIQUE_VIOLATION) {
        throw failed("save the subscription", error);
      }

      // Another request got there first: with this same subscription, or with
      // the one unfinished or running subscription of this kind allowed.
      const existing =
        (await findByProviderId(
          subscription.provider,
          subscription.providerSubscriptionId,
        )) ??
        (subscription.signupId
          ? (await listBySignup(subscription.signupId)).find(
              (s) =>
                s.kind === subscription.kind &&
                ["pending", "active", "past_due"].includes(s.status),
            )
          : undefined);
      if (!existing) throw failed("save the subscription", error);
      return { subscription: existing, created: false };
    },

    async listDueForSync({ now, pendingSince, limit }) {
      const { data, error } = await table()
        .select(SELECT)
        .or(
          [
            `and(status.in.(active,past_due),or(paid_until.is.null,paid_until.lt.${now.toISOString()}))`,
            `and(status.eq.pending,created_at.lt.${pendingSince.toISOString()})`,
          ].join(","),
        )
        // Last touched first, so ones that stay overdue can't crowd out others.
        .order("updated_at")
        .limit(limit)
        .returns<Record<string, unknown>[]>();
      if (error) throw failed("list subscriptions to check", error);
      return data.map(fromRow);
    },

    async update(id, changes) {
      const { data, error } = await table()
        .update(toRow(changes))
        .eq(COLUMNS.id, id)
        .select(SELECT)
        .single<Record<string, unknown>>();
      if (error) throw failed("update the subscription", error);
      return fromRow(data);
    },
  };
}
