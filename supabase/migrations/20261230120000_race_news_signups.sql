-- Home page "tell me first" sign-ups: people who want the first race date by email.
-- Written by POST /api/race-news and read by the admin page, both with the service role.

create table if not exists public.race_news_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and char_length(email) <= 254),
  ip_hash text,
  created_at timestamptz not null default now()
);

comment on table public.race_news_signups is
  'Emails left on the home page to hear about the first race. Service role only.';

create index if not exists race_news_signups_ip_recent_idx
  on public.race_news_signups (ip_hash, created_at);

-- No policies on purpose: nobody can read or write this list with a public key.
alter table public.race_news_signups enable row level security;
revoke all on public.race_news_signups from anon, authenticated;
