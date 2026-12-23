-- Every recurring subscription, whichever payment gateway bills it. Nothing
-- here is specific to one gateway: "provider" says who bills it, and each
-- gateway's code translates its own statuses into ours. A new gateway needs no
-- change to the database.
create table if not exists public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  signup_id                uuid references public."Signup" (id) on delete set null,

  -- Who bills it, and its ID there. Only the format is checked, so adding a
  -- gateway doesn't need a migration.
  provider                 text not null check (provider ~ '^[a-z][a-z0-9_]*$'),
  provider_subscription_id text not null check (provider_subscription_id <> ''),

  -- What was bought: {grow}, {content-creation}, or several add-ons at once.
  kind                     text not null check (kind in ('plan', 'upsell', 'addon')),
  items                    text[] not null check (cardinality(items) > 0),

  -- pending:  waiting for the customer to approve it
  -- past_due: a payment failed and the gateway has paused billing
  status                   text not null default 'pending'
                             check (status in ('pending', 'active', 'past_due', 'cancelled', 'expired')),

  -- Regular monthly price. Null until read from the gateway.
  amount                   numeric(12, 2) check (amount >= 0),
  currency                 text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),

  -- Billing dates from the gateway. Null means "not known yet", never "not paid".
  next_billing_time        timestamptz,
  last_payment_at          timestamptz,
  paid_until               timestamptz,

  cancelled_at             timestamptz,
  cancel_reason            text,

  -- Billing details given at checkout.
  email                    text,
  full_name                text,
  country                  text,
  postal_code              text,
  instagram_username       text,

  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),

  -- Two gateways could use the same ID, so it's only unique within one.
  constraint subscriptions_provider_id_key unique (provider, provider_subscription_id),
  -- Lets a refund's foreign key prove it's from the gateway that billed.
  constraint subscriptions_id_provider_key unique (id, provider)
);

comment on column public.subscriptions.paid_until is
  'End of the trial or paid period. A cancelled customer keeps access until then.';

-- A customer's subscriptions, newest first.
create index if not exists subscriptions_signup_id_idx
  on public.subscriptions (signup_id, created_at desc);
-- "Has this email already paid?" at signup and account creation.
create index if not exists subscriptions_email_idx
  on public.subscriptions (lower(email));

-- Keeps updated_at right whichever code path changes the row.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- Written and read only by the server with the service role. No public policies.
alter table public.subscriptions enable row level security;

-- Copy what the PayPal-only tables hold. The app still uses those tables until
-- its code moves over, so they're left exactly as they are. Repeating this only
-- adds rows that are missing.
insert into public.subscriptions (
  signup_id, provider, provider_subscription_id, kind, items, status, amount,
  cancelled_at, cancel_reason,
  email, full_name, country, postal_code, instagram_username, created_at
)
select
  old.signup_id,
  'paypal',
  old.paypal_subscription_id,
  old.kind,
  old.items,
  case old.status
    -- APPROVED: the customer agreed and PayPal is about to activate it.
    when 'ACTIVE' then 'active'
    when 'APPROVED' then 'active'
    when 'SUSPENDED' then 'past_due'
    when 'CANCELLED' then 'cancelled'
    when 'EXPIRED' then 'expired'
    else 'pending'
  end,
  old.amount,
  cancellation.created_at,
  cancellation.reason,
  old.email, old.full_name, old.country, old.postal_code,
  old.instagram_username, old.created_at
from (
  -- The plan's price was never stored, so it stays null until synced.
  select signup_id, paypal_subscription_id, 'plan' as kind,
         array[coalesce(plan, 'unknown')] as items, status,
         null::numeric as amount,
         email, full_name, country, postal_code, instagram_username, created_at
  from public.paypal_subscriptions
  union all
  select signup_id, paypal_subscription_id, 'upsell', array[offer], status,
         monthly_amount, email, null, null, null, instagram_username, created_at
  from public.paypal_upsells
  union all
  select signup_id, paypal_subscription_id, 'addon', addons, status,
         monthly_amount, email, null, null, null, instagram_username, created_at
  from public.paypal_addons
) as old
left join lateral (
  select c.created_at, c.reason
  from public.subscription_cancellations c
  where c.paypal_subscription_id = old.paypal_subscription_id
  order by c.created_at desc
  limit 1
) as cancellation on true
on conflict (provider, provider_subscription_id) do nothing;

notify pgrst, 'reload schema';
