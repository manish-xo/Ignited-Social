-- The upsell and add-on subscriptions sold on top of a main plan. Both tables
-- were first created by hand in Supabase; this puts them in the repo so every
-- environment has the same ones. Where they already exist, only missing
-- constraints and indexes are added.
create table if not exists public.paypal_upsells (
  id                     uuid primary key default gen_random_uuid(),
  signup_id              uuid references public."Signup" (id) on delete set null,
  paypal_subscription_id text not null unique,
  -- PayPal ID of the main plan as sent by the browser: informational only, so
  -- deliberately not a foreign key.
  parent_subscription_id text,
  offer                  text not null,
  first_month_amount     numeric not null,
  monthly_amount         numeric not null,
  status                 text not null,
  email                  text not null,
  instagram_username     text,
  created_at             timestamptz not null default now()
);

create table if not exists public.paypal_addons (
  id                     uuid primary key default gen_random_uuid(),
  signup_id              uuid references public."Signup" (id) on delete set null,
  paypal_subscription_id text not null unique,
  parent_subscription_id text,
  addons                 text[] not null,
  monthly_amount         numeric not null,
  status                 text not null,
  email                  text not null,
  instagram_username     text,
  created_at             timestamptz not null default now()
);

-- Tables made by hand may lack the two rules billing relies on: one row per
-- PayPal subscription, and a real link to the signup.
do $$
declare
  tbl text;
begin
  foreach tbl in array array['paypal_upsells', 'paypal_addons'] loop
    if not exists (
      select 1
      from pg_index i
      join pg_attribute a
        on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
      where i.indrelid = format('public.%I', tbl)::regclass
        and i.indisunique
        and i.indnkeyatts = 1
        and i.indpred is null
        and a.attname = 'paypal_subscription_id'
    ) then
      execute format(
        'alter table public.%I add constraint %I unique (paypal_subscription_id)',
        tbl, tbl || '_paypal_subscription_id_key'
      );
    end if;

    if not exists (
      select 1
      from pg_constraint c
      join pg_attribute a
        on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.conrelid = format('public.%I', tbl)::regclass
        and c.contype = 'f'
        and c.confrelid = 'public."Signup"'::regclass
        and a.attname = 'signup_id'
    ) then
      execute format(
        'alter table public.%I add constraint %I foreign key (signup_id) '
        'references public."Signup" (id) on delete set null',
        tbl, tbl || '_signup_id_fkey'
      );
    end if;
  end loop;
end
$$;

create index if not exists paypal_upsells_signup_id_idx
  on public.paypal_upsells (signup_id);
create index if not exists paypal_addons_signup_id_idx
  on public.paypal_addons (signup_id);

-- Written and read only by the server with the service role. No public policies.
alter table public.paypal_upsells enable row level security;
alter table public.paypal_addons enable row level security;

notify pgrst, 'reload schema';
