-- Unfinished onboarding: the answers so far and the step the customer was
-- on, so closing the window and logging in later resumes where they left.
-- One row per customer, overwritten on every step. Deleted once onboarding
-- is finished (the finished answers live in onboarding_responses).
-- The Instagram password and backup codes are never stored here.
create table if not exists public.onboarding_progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  answers    jsonb not null default '{}'::jsonb,
  step_id    text,
  updated_at timestamptz not null default now()
);

-- Written only by the server with the service role. No public policies.
alter table public.onboarding_progress enable row level security;
