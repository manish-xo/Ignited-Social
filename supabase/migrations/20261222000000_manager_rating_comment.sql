-- Customers leave written feedback about their Brand Manager. Star ratings
-- are no longer asked for, so a row can have a comment and no rating.
alter table public.manager_ratings
  add column if not exists comment text
  check (comment is null or char_length(comment) <= 1000);

alter table public.manager_ratings
  alter column rating drop not null;

notify pgrst, 'reload schema';
