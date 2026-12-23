-- Refunds are never automatic: the customer asks for one with a reason, and an
-- admin approves or rejects it. Only an approved one is sent to the gateway.
--
-- requested:  waiting for an admin
-- processing: approved, and we don't know yet whether the gateway did it.
--             Approving again is safe: a payment can't be refunded twice.
-- failed:     the gateway refused, so no money moved
alter table public.subscription_refunds
  add column if not exists reason text not null
    check (length(reason) between 1 and 1000),
  add column if not exists reviewed_by uuid
    references auth.users (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  -- Shown to the customer.
  add column if not exists review_note text,
  -- Nothing retries by itself any more.
  drop column if exists attempts;

alter table public.subscription_refunds
  drop constraint if exists subscription_refunds_status_check;
alter table public.subscription_refunds
  add constraint subscription_refunds_status_check
    check (status in ('requested', 'processing', 'completed', 'failed', 'rejected')),
  alter column status set default 'requested';

-- The admin's list, newest first.
drop index if exists public.subscription_refunds_unfinished_idx;
create index if not exists subscription_refunds_created_at_idx
  on public.subscription_refunds (created_at desc);

notify pgrst, 'reload schema';
