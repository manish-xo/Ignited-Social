import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subscription } from "./types";

export type RefundStatus =
  | "requested" // waiting for an admin
  | "processing" // approved; not known yet whether the gateway did it
  | "completed"
  | "failed" // the gateway refused, so no money moved
  | "rejected";

/** Dates are ISO strings. */
export interface Refund {
  id: string;
  subscriptionId: string;
  provider: string;
  paymentId: string;
  /** The gateway's ID for the refund. */
  refundId: string | null;
  amount: number;
  currency: string;
  status: RefundStatus;
  /** Why the customer wants it. */
  reason: string;
  /** The admin's answer, shown to the customer. */
  note: string | null;
  /** What the gateway said. Only for the admin. */
  lastError: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export type NewRefund = Pick<
  Refund,
  "subscriptionId" | "provider" | "paymentId" | "amount" | "currency" | "reason"
>;

export type RefundChanges = Partial<
  Pick<
    Refund,
    "status" | "refundId" | "note" | "lastError" | "reviewedBy" | "reviewedAt"
  >
>;

/** A refund with what an admin needs to decide on it. */
export interface RefundForReview extends Refund {
  subscription: Pick<
    Subscription,
    | "providerSubscriptionId"
    | "items"
    | "status"
    | "email"
    | "fullName"
    | "instagramUsername"
    | "cancelReason"
    | "cancelledAt"
    | "createdAt"
  >;
}

/** Where refund requests are kept. The refund rules only know this interface. */
export interface RefundStore {
  /** One per payment: if it already has one, that one is returned. */
  insert(refund: NewRefund): Promise<Refund>;
  /**
   * Changes a refund only while its status is one of `from`, so two admins
   * can't both act on it. Null if it isn't (or there's no such refund).
   */
  transition(
    id: string,
    from: RefundStatus[],
    changes: RefundChanges,
  ): Promise<Refund | null>;
  listBySubscriptions(subscriptionIds: string[]): Promise<Refund[]>;
  /** Newest first. */
  listForReview(statuses: RefundStatus[], limit: number): Promise<RefundForReview[]>;
}

const UNIQUE_VIOLATION = "23505";

const SELECT = `
  id, provider, amount, currency, status, reason,
  subscriptionId:subscription_id, paymentId:provider_payment_id,
  refundId:provider_refund_id, note:review_note, lastError:last_error,
  reviewedBy:reviewed_by, reviewedAt:reviewed_at, createdAt:created_at
`;
const SELECT_FOR_REVIEW = `${SELECT},
  subscription:subscriptions!subscription_refunds_subscription_fkey (
    items, status, email,
    providerSubscriptionId:provider_subscription_id, fullName:full_name,
    instagramUsername:instagram_username, cancelReason:cancel_reason,
    cancelledAt:cancelled_at, createdAt:created_at
  )
`;

const failed = (action: string, error: { message: string }) =>
  new Error(`Couldn't ${action}: ${error.message}`, { cause: error });

export function createSupabaseRefundStore(db: SupabaseClient): RefundStore {
  const table = () => db.from("subscription_refunds");

  return {
    async insert(refund) {
      const { data, error } = await table()
        .insert({
          subscription_id: refund.subscriptionId,
          provider: refund.provider,
          provider_payment_id: refund.paymentId,
          amount: refund.amount,
          currency: refund.currency,
          reason: refund.reason,
        })
        .select(SELECT)
        .single<Refund>();
      if (!error) return data;
      if (error.code !== UNIQUE_VIOLATION) {
        throw failed("save the refund request", error);
      }
      const { data: existing, error: readError } = await table()
        .select(SELECT)
        .eq("provider", refund.provider)
        .eq("provider_payment_id", refund.paymentId)
        .single<Refund>();
      if (readError) throw failed("load the refund request", readError);
      return existing;
    },

    async transition(id, from, changes) {
      const { data, error } = await table()
        // Fields left undefined are dropped, so they stay as they are.
        .update({
          status: changes.status,
          provider_refund_id: changes.refundId,
          review_note: changes.note,
          last_error: changes.lastError,
          reviewed_by: changes.reviewedBy,
          reviewed_at: changes.reviewedAt,
        })
        .eq("id", id)
        .in("status", from)
        .select(SELECT)
        .maybeSingle<Refund>();
      if (error) throw failed("update the refund", error);
      return data;
    },

    async listBySubscriptions(subscriptionIds) {
      if (!subscriptionIds.length) return [];
      const { data, error } = await table()
        .select(SELECT)
        .in("subscription_id", subscriptionIds)
        .returns<Refund[]>();
      if (error) throw failed("load the customer's refunds", error);
      return data;
    },

    async listForReview(statuses, limit) {
      const { data, error } = await table()
        .select(SELECT_FOR_REVIEW)
        .in("status", statuses)
        .order("created_at", { ascending: false })
        .limit(limit)
        .returns<RefundForReview[]>();
      if (error) throw failed("list refund requests", error);
      return data;
    },
  };
}
