-- Let the number of teams follow the number of finishers, unless the producer sets it by hand.

alter table public.distance_payout_settings
  add column if not exists team_count_mode text
    check (team_count_mode in ('auto', 'manual'));

-- Rows saved before this keep their number if the producer moved it off the default of 5,
-- or if results are already published, so re-publishing an old race pays the same checks.
update public.distance_payout_settings s
set team_count_mode = case
  when s.division_count <> 5 or exists (
    select 1 from public.distances d where d.id = s.distance_id and d.results_published_at is not null
  ) then 'manual'
  else 'auto'
end
where s.team_count_mode is null;

alter table public.distance_payout_settings
  alter column team_count_mode set default 'auto',
  alter column team_count_mode set not null;

comment on column public.distance_payout_settings.team_count_mode is
  'auto = team count comes from the number of finishers when results are worked out, manual = use division_count.';

notify pgrst, 'reload schema';
