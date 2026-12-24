-- Full billing address on each subscription, taken from what the customer
-- entered in the PayPal checkout and editable on Billing. Country and
-- postal_code already exist.
alter table public.paypal_subscriptions
  add column if not exists address_line1 text,
  add column if not exists address_line2 text,
  add column if not exists city text,
  add column if not exists state text;

notify pgrst, 'reload schema';
