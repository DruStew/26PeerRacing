-- Producer payout formats (even / team size / prizes only), prize lists, and prize awards.

-- ---------------------------------------------------------------------------
-- Settings: which format a race uses, plus its prize list
-- ---------------------------------------------------------------------------

alter table public.distance_payout_settings
  add column if not exists payout_format text not null default 'even'
    check (payout_format in ('even', 'team_size', 'prizes')),
  -- Off for rows saved before this shipped so re-publishing an old race pays the same checks.
  -- The app turns it on for races set up from now on.
  add column if not exists entry_fee_top_up boolean not null default false,
  add column if not exists prizes jsonb not null default '[]'::jsonb
    check (jsonb_typeof(prizes) = 'array');

comment on column public.distance_payout_settings.payout_format is
  'even = Even Team Payouts, team_size = Team Size Payouts, prizes = prize list only, no cash.';
comment on column public.distance_payout_settings.entry_fee_top_up is
  'Lift checks below the entry fee out of the same team''s 1st-place check.';
comment on column public.distance_payout_settings.prizes is
  'Prize list: [{id, item, value_cents (retail), cost_cents (actual cost), team, place}]. Any format can carry prizes.';

-- ---------------------------------------------------------------------------
-- Awards: who won which prize, written when results publish
-- ---------------------------------------------------------------------------

create table if not exists public.prize_awards (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  distance_id uuid not null references public.distances (id) on delete cascade,
  -- Unpublish and re-publish delete results, which clears their awards too.
  result_id uuid not null references public.results (id) on delete cascade,
  team text not null,
  place integer not null check (place >= 1),
  item text not null,
  value_cents integer not null check (value_cents > 0),
  created_at timestamptz not null default now()
);

comment on table public.prize_awards is
  'One row per prize won, tied to the winning result. Publicly readable, so it holds retail value only, never actual cost.';

create index if not exists prize_awards_distance_idx on public.prize_awards (distance_id);
create index if not exists prize_awards_result_idx on public.prize_awards (result_id);

alter table public.prize_awards enable row level security;

-- Same visibility as results. Writes go through the service role on publish only.
drop policy if exists prize_awards_select_public on public.prize_awards;
create policy prize_awards_select_public
  on public.prize_awards for select
  to public
  using (
    exists (
      select 1 from public.events e
      where e.id = prize_awards.event_id
        and e.results_published = true
    )
  );

-- ---------------------------------------------------------------------------
-- Finance snapshot: prize totals next to the cash totals
-- ---------------------------------------------------------------------------

alter table public.distance_financial_snapshots
  add column if not exists payout_format text not null default 'even',
  add column if not exists prizes_awarded_count integer not null default 0,
  add column if not exists prize_value_cents bigint not null default 0,
  add column if not exists prize_cost_cents bigint not null default 0;

comment on column public.distance_financial_snapshots.prize_value_cents is
  'Retail value of prizes won by finishers. Unclaimed prizes are not counted.';
comment on column public.distance_financial_snapshots.prize_cost_cents is
  'What those same prizes actually cost. Internal only.';

notify pgrst, 'reload schema';
