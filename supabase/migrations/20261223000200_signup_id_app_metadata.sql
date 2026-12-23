-- Which signup a login belongs to decides whose billing it sees. It was in
-- user_metadata, which users can edit themselves; app_metadata is only
-- writable by the server. Copied only where the emails match, so an ID someone
-- already changed isn't carried over.
update auth.users u
set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb)
                        || jsonb_build_object('signup_id', s.id)
from public."Signup" s
where s.id::text = u.raw_user_meta_data ->> 'signup_id'
  and lower(s.email) = lower(u.email)
  and not (coalesce(u.raw_app_meta_data, '{}'::jsonb) ? 'signup_id');
