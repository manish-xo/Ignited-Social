-- The full billing address on each subscription: entered on the payment page
-- and editable on the dashboard's Billing tab. email, full_name, country and
-- postal_code already exist.
alter table public.subscriptions
  add column if not exists address_line1 text,
  add column if not exists address_line2 text,
  add column if not exists city text,
  add column if not exists state text;

-- Addresses already saved on the old PayPal-only table (where
-- 20261224000000_billing_address added these columns) come across too.
-- Only fills what's empty, so running this again changes nothing.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'paypal_subscriptions'
      and column_name = 'address_line1'
  ) then
    update public.subscriptions s
    set address_line1 = coalesce(s.address_line1, old.address_line1),
        address_line2 = coalesce(s.address_line2, old.address_line2),
        city          = coalesce(s.city, old.city),
        state         = coalesce(s.state, old.state)
    from public.paypal_subscriptions old
    where s.provider = 'paypal'
      and s.provider_subscription_id = old.paypal_subscription_id
      and (old.address_line1 is not null or old.city is not null);
  end if;
end;
$$;

notify pgrst, 'reload schema';
