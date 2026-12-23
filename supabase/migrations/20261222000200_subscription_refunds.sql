-- Refunds given when a customer cancels. One row per payment, so a payment
-- can't be refunded twice.
create table if not exists public.subscription_refunds (
  id                  uuid primary key default gen_random_uuid(),
  subscription_id     uuid not null,
  provider            text not null,
  provider_payment_id text not null check (provider_payment_id <> ''),
  -- Null until the gateway accepts the refund.
  provider_refund_id  text,
  amount              numeric(12, 2) not null check (amount > 0),
  currency            text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  status              text not null default 'pending'
                        check (status in ('pending', 'completed', 'failed')),
  attempts            integer not null default 0 check (attempts >= 0),
  last_error          text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  -- Both columns, so a refund can't name a different gateway from its
  -- subscription. "restrict" keeps the money trail: a subscription with
  -- refunds can't be deleted.
  constraint subscription_refunds_subscription_fkey
    foreign key (subscription_id, provider)
    references public.subscriptions (id, provider) on delete restrict,
  constraint subscription_refunds_payment_key unique (provider, provider_payment_id),
  constraint subscription_refunds_refund_key unique (provider, provider_refund_id)
);

create index if not exists subscription_refunds_subscription_id_idx
  on public.subscription_refunds (subscription_id);
-- Only the unfinished ones, so the retry job stays fast as the history grows.
create index if not exists subscription_refunds_unfinished_idx
  on public.subscription_refunds (created_at)
  where status <> 'completed';

create or replace trigger subscription_refunds_set_updated_at
  before update on public.subscription_refunds
  for each row execute function public.set_updated_at();

-- Written and read only by the server with the service role. No public policies.
alter table public.subscription_refunds enable row level security;

notify pgrst, 'reload schema';
