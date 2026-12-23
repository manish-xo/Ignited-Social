-- A customer can have only one plan, and one content upsell, open at a time.
-- PayPal doesn't stop duplicates, so this is what keeps two tabs (or a retry)
-- from subscribing someone twice. Add-ons aren't covered: different ones can
-- run side by side, so the app checks those.
create unique index if not exists subscriptions_one_open_idx
  on public.subscriptions (signup_id, kind)
  where kind <> 'addon' and status in ('pending', 'active', 'past_due');

-- Emails are looked up exactly, so keep them all lower case.
update public.subscriptions set email = lower(email) where email <> lower(email);
alter table public.subscriptions
  drop constraint if exists subscriptions_email_lowercase;
alter table public.subscriptions
  add constraint subscriptions_email_lowercase check (email = lower(email));

drop index if exists public.subscriptions_email_idx;
create index if not exists subscriptions_email_plain_idx
  on public.subscriptions (email);

notify pgrst, 'reload schema';
