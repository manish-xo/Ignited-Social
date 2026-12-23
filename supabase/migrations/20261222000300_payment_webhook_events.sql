-- Every webhook a payment gateway sends us. Gateways can deliver the same event
-- more than once, so the gateway plus its event ID is the primary key: a repeat
-- can't be stored twice.
create table if not exists public.payment_webhook_events (
  provider                 text not null check (provider ~ '^[a-z][a-z0-9_]*$'),
  event_id                 text not null check (event_id <> ''),
  event_type               text not null,
  -- Not a foreign key: an event can arrive before we've saved the subscription.
  provider_subscription_id text,
  payload                  jsonb not null,
  status                   text not null default 'received'
                             check (status in ('received', 'processed', 'failed')),
  attempts                 integer not null default 0 check (attempts >= 0),
  last_error               text,
  received_at              timestamptz not null default now(),
  processed_at             timestamptz,
  primary key (provider, event_id)
);

-- One subscription's history, newest first.
create index if not exists payment_webhook_events_subscription_idx
  on public.payment_webhook_events (provider, provider_subscription_id, received_at desc);
-- Only the unfinished ones, so the retry job stays fast as the history grows.
create index if not exists payment_webhook_events_unfinished_idx
  on public.payment_webhook_events (received_at)
  where status <> 'processed';

-- Payloads hold customers' names and emails. Written and read only by the
-- server with the service role. No public policies.
alter table public.payment_webhook_events enable row level security;

notify pgrst, 'reload schema';
