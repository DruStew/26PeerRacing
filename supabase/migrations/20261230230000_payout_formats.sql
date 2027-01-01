-- How a race's cash splits across teams, chosen by the producer per distance.
-- Prizes-only races already exist as cash_payouts_enabled = false.
-- Races saved before this keep paying exactly what they paid: even split, no top-up.

alter table public.distance_payout_settings
  add column if not exists payout_format text not null default 'even'
    check (payout_format in ('even', 'team_size')),
  add column if not exists entry_fee_top_up boolean not null default false;

comment on column public.distance_payout_settings.payout_format is
  'even = equal money to each team; team_size = each team''s money matches its share of the runners.';
comment on column public.distance_payout_settings.entry_fee_top_up is
  'Lift checks below the entry fee out of the same team''s 1st-place check.';

notify pgrst, 'reload schema';
