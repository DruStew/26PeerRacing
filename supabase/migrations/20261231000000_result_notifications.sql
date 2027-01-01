-- "Results are official" emails: one row per runner per race, so nobody is emailed twice.

create table if not exists public.result_notifications (
  distance_id uuid not null references public.distances (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  sent_at timestamptz null,
  primary key (distance_id, user_id)
);

comment on table public.result_notifications is
  'Runners told their results are official. Claimed before sending, stamped sent_at after. Kept through unpublish and re-publish.';

-- Server only: no policies, so just the service role can read or write it.
alter table public.result_notifications enable row level security;

notify pgrst, 'reload schema';
