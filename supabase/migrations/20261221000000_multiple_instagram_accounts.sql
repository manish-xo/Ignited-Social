-- One login, several Instagram accounts. Each account is its own Signup row
-- (with its own PayPal plan, onboarding answers and Instagram login), linked
-- to the customer's login through Signup.user_id. The first account is still
-- the one in the login's user_metadata.signup_id, so nothing changes for
-- customers with a single account.
--
-- Run this in Supabase before deploying the code that uses it: from then on
-- answers and Instagram logins are saved per account (signup_id), not per
-- login (user_id).

-- 1. Which login each signup belongs to. Filled in for existing customers
--    from their login's signup_id.
alter table public."Signup"
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create index if not exists signup_user_id_idx on public."Signup" (user_id);

update public."Signup" s
   set user_id = u.id
  from auth.users u
 where s.user_id is null
   and u.raw_user_meta_data ->> 'signup_id' = s.id::text;

-- 2. One email can now own several Instagram accounts, so the email no longer
--    has to be unique. (Public signup still refuses an email that has already
--    paid; extra accounts are only added from the dashboard.)
do $$
declare
  r record;
begin
  for r in
    select c.conname
      from pg_constraint c
     where c.conrelid = 'public."Signup"'::regclass
       and c.contype = 'u'
       and pg_get_constraintdef(c.oid) ilike '%(email)%'
  loop
    execute format('alter table public."Signup" drop constraint %I', r.conname);
  end loop;

  for r in
    select i.indexname
      from pg_indexes i
     where i.schemaname = 'public'
       and i.tablename = 'Signup'
       and i.indexdef ilike 'create unique index%'
       and i.indexdef ilike '%(email)%'
  loop
    execute format('drop index if exists public.%I', r.indexname);
  end loop;
end $$;

create index if not exists signup_email_idx on public."Signup" (lower(email));

-- 3. Onboarding answers: one row per Instagram account instead of per login.
update public.onboarding_responses o
   set signup_id = (u.raw_user_meta_data ->> 'signup_id')::uuid
  from auth.users u
 where o.signup_id is null
   and o.user_id = u.id
   and u.raw_user_meta_data ->> 'signup_id' is not null;

-- 4. Instagram logins: the same, one per account.
alter table public.instagram_credentials
  add column if not exists signup_id uuid references public."Signup" (id) on delete cascade;

update public.instagram_credentials c
   set signup_id = (u.raw_user_meta_data ->> 'signup_id')::uuid
  from auth.users u
 where c.signup_id is null
   and c.user_id = u.id
   and u.raw_user_meta_data ->> 'signup_id' is not null;

-- Drop "one row per login" on both tables (whatever the constraint or index
-- is called), then make it one row per account. If user_id was the primary
-- key, the table gets an id column as its key instead.
do $$
declare
  t text;
  r record;
begin
  foreach t in array array['onboarding_responses', 'instagram_credentials'] loop
    for r in
      select c.conname
        from pg_constraint c
       where c.conrelid = format('public.%I', t)::regclass
         and c.contype in ('u', 'p')
         and pg_get_constraintdef(c.oid) ilike '%(user_id)'
    loop
      execute format('alter table public.%I drop constraint %I', t, r.conname);
    end loop;

    if not exists (
      select 1 from pg_constraint
       where conrelid = format('public.%I', t)::regclass and contype = 'p'
    ) then
      execute format(
        'alter table public.%I add column if not exists id uuid not null default gen_random_uuid()', t);
      execute format('alter table public.%I add primary key (id)', t);
    end if;

    for r in
      select i.indexname
        from pg_indexes i
       where i.schemaname = 'public'
         and i.tablename = t
         and i.indexdef ilike 'create unique index%'
         and i.indexdef ilike '%(user_id)%'
    loop
      execute format('drop index if exists public.%I', r.indexname);
    end loop;
  end loop;
end $$;

create unique index if not exists onboarding_responses_signup_id_key
  on public.onboarding_responses (signup_id);
create index if not exists onboarding_responses_user_id_idx
  on public.onboarding_responses (user_id);

create unique index if not exists instagram_credentials_signup_id_key
  on public.instagram_credentials (signup_id);
create index if not exists instagram_credentials_user_id_idx
  on public.instagram_credentials (user_id);

-- 5. Unfinished onboarding stays one at a time per login, but now records
--    which account it is for, so it never resumes on the wrong one.
alter table public.onboarding_progress
  add column if not exists signup_id uuid references public."Signup" (id) on delete cascade;

notify pgrst, 'reload schema';
