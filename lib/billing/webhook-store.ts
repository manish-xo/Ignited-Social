import type { SupabaseClient } from "@supabase/supabase-js";
import type { WebhookEvent } from "./gateway";

/** A saved event that still has to be handled. */
export interface UnfinishedEvent {
  provider: string;
  id: string;
  subscriptionId: string | null;
  attempts: number;
}

/** Where webhooks are kept. The webhook rules only know this interface. */
export interface WebhookStore {
  /** Saves an event once. Null if it has already been handled. */
  receive(provider: string, event: WebhookEvent): Promise<UnfinishedEvent | null>;
  markProcessed(event: UnfinishedEvent): Promise<void>;
  markFailed(event: UnfinishedEvent, error: string): Promise<void>;
  /** Oldest first, leaving out ones that have failed `maxAttempts` times. */
  listUnfinished(input: {
    maxAttempts: number;
    limit: number;
  }): Promise<UnfinishedEvent[]>;
}

interface Row {
  provider: string;
  event_id: string;
  provider_subscription_id: string | null;
  status: "received" | "processed" | "failed";
  attempts: number;
}

const SELECT = "provider, event_id, provider_subscription_id, status, attempts";

const fromRow = (row: Row): UnfinishedEvent => ({
  provider: row.provider,
  id: row.event_id,
  subscriptionId: row.provider_subscription_id,
  attempts: row.attempts,
});

const failed = (action: string, error: { message: string }) =>
  new Error(`Couldn't ${action}: ${error.message}`, { cause: error });

export function createSupabaseWebhookStore(db: SupabaseClient): WebhookStore {
  const table = () => db.from("payment_webhook_events");

  const finish = async (event: UnfinishedEvent, values: object) => {
    const { error } = await table()
      .update({ attempts: event.attempts + 1, ...values })
      .eq("provider", event.provider)
      .eq("event_id", event.id);
    if (error) throw failed("update the webhook event", error);
  };

  return {
    async receive(provider, event) {
      const { error } = await table().upsert(
        {
          provider,
          event_id: event.id,
          event_type: event.type,
          provider_subscription_id: event.subscriptionId,
          payload: event.payload,
        },
        { onConflict: "provider,event_id", ignoreDuplicates: true },
      );
      if (error) throw failed("save the webhook event", error);

      const { data, error: readError } = await table()
        .select(SELECT)
        .eq("provider", provider)
        .eq("event_id", event.id)
        .single<Row>();
      if (readError) throw failed("load the webhook event", readError);
      return data.status === "processed" ? null : fromRow(data);
    },

    markProcessed: (event) =>
      finish(event, {
        status: "processed",
        processed_at: new Date().toISOString(),
        last_error: null,
      }),

    markFailed: (event, message) =>
      finish(event, { status: "failed", last_error: message.slice(0, 1000) }),

    async listUnfinished({ maxAttempts, limit }) {
      const { data, error } = await table()
        .select(SELECT)
        .neq("status", "processed")
        .lt("attempts", maxAttempts)
        .order("received_at")
        .limit(limit)
        .returns<Row[]>();
      if (error) throw failed("list unfinished webhook events", error);
      return data.map(fromRow);
    },
  };
}
