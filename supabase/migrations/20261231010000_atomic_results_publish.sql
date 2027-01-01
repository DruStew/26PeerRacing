-- Publish and unpublish a race's results as one all-or-nothing step.
--
-- The app used to do this as a dozen separate writes, so a dropped connection partway
-- through could leave a race with its old results deleted and the new ones half written,
-- or results showing with wallets not credited. A function runs in a single transaction:
-- if any part fails, everything goes back to how it was.
--
-- The app still works out placements and money (lib/results-console/publication.ts).
-- These functions only store them.

-- Takes the event's row lock, so publishes for the same event queue up instead of mixing,
-- then clears whatever is currently published for the distance.
--
-- p_next_prizes is what is about to be awarded. Returns the pickup record of every prize that is
-- still going to the same runner, so it can be carried over. If a prize that was already handed
-- out would change or disappear, stops with code PRIZE (detail = how many) unless told to replace.
create or replace function public.clear_published_distance(
  p_event_id uuid,
  p_distance_id uuid,
  p_next_prizes jsonb,
  p_replace_completed_prizes boolean
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_kept jsonb;
  v_completed_lost integer;
begin
  perform 1 from events where id = p_event_id for no key update;
  if not found or not exists (
    select 1 from distances where id = p_distance_id and event_id = p_event_id
  ) then
    raise exception 'Distance not found for this event.';
  end if;

  -- Wait for any pickup update already in progress, so it isn't lost.
  perform 1
  from prize_award_fulfillment f
  join published_prize_awards a on a.id = f.award_id
  where a.distance_id = p_distance_id
  for update of f;

  with matched as (
    select f.status, f.fulfilled_at, f.fulfilled_by, f.note, n.id as next_id
    from published_prize_awards a
    join prize_award_fulfillment f on f.award_id = a.id
    join results r on r.id = a.result_id
    left join jsonb_to_recordset(p_next_prizes) as n(
      id uuid, entry_id uuid, category text, division text, place integer, award_order integer,
      prize_name text, cost_cents integer, retail_value_cents integer
    )
      on n.entry_id = r.entry_id
      and n.category = a.category
      and n.division = a.division
      and n.place = a.place
      and n.award_order = a.award_order
      and n.prize_name = a.prize_name
      and n.cost_cents = f.cost_cents
      and n.retail_value_cents = a.retail_value_cents
    where a.distance_id = p_distance_id
  )
  select
    coalesce(jsonb_agg(to_jsonb(matched)) filter (where next_id is not null), '[]'::jsonb),
    count(*) filter (where next_id is null and status in ('picked_up', 'shipped', 'delivered'))
  into v_kept, v_completed_lost
  from matched;

  if v_completed_lost > 0 and not coalesce(p_replace_completed_prizes, false) then
    raise exception 'Completed prize awards would change.'
      using errcode = 'PRIZE', detail = v_completed_lost::text;
  end if;

  delete from badges where event_id = p_event_id and distance_id = p_distance_id;
  -- Published prizes and their pickup records go with their results.
  delete from results where event_id = p_event_id and distance_id = p_distance_id;
  delete from wallet_ledger
  where category in ('race_payout', 'promoter_event_earnings')
    and metadata->>'distance_id' = p_distance_id::text;

  return v_kept;
end;
$$;

create or replace function public.refresh_event_results_published(p_event_id uuid)
returns void
language sql
set search_path = public
as $$
  update events
  set results_published = exists (
    select 1 from distances where event_id = p_event_id and results_published_at is not null
  )
  where id = p_event_id;
$$;

-- p_publication: { published_at, results[], badges[], prizes[], wallet_credits[], snapshot{}, shootout{} }
create or replace function public.publish_distance_results(
  p_event_id uuid,
  p_distance_id uuid,
  p_publication jsonb,
  p_replace_completed_prizes boolean default false
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_published_at timestamptz := (p_publication->>'published_at')::timestamptz;
  v_prizes jsonb := coalesce(p_publication->'prizes', '[]'::jsonb);
  v_kept_pickups jsonb;
begin
  if v_published_at is null or coalesce(jsonb_array_length(p_publication->'results'), 0) = 0 then
    raise exception 'Nothing to publish.';
  end if;

  v_kept_pickups := clear_published_distance(p_event_id, p_distance_id, v_prizes, p_replace_completed_prizes);

  insert into results (
    id, event_id, distance_id, entry_id, user_id, bib, first_name, last_name, finish_time_ms, overall_rank,
    division, division_place, payout_cents,
    female_incentive_division, female_incentive_place, female_incentive_payout_cents,
    military_incentive_division, military_incentive_place, military_incentive_payout_cents,
    published, published_at
  )
  select
    r.id, p_event_id, p_distance_id, r.entry_id, r.user_id, r.bib, r.first_name, r.last_name, r.finish_time_ms,
    r.overall_rank, r.division, r.division_place, r.payout_cents,
    r.female_incentive_division, r.female_incentive_place, r.female_incentive_payout_cents,
    r.military_incentive_division, r.military_incentive_place, r.military_incentive_payout_cents,
    true, v_published_at
  from jsonb_to_recordset(p_publication->'results') as r(
    id uuid, entry_id uuid, user_id uuid, bib text, first_name text, last_name text, finish_time_ms integer,
    overall_rank integer, division text, division_place integer, payout_cents integer,
    female_incentive_division text, female_incentive_place integer, female_incentive_payout_cents integer,
    military_incentive_division text, military_incentive_place integer, military_incentive_payout_cents integer
  );

  insert into badges (
    event_id, distance_id, user_id, entry_id, result_id, badge_key, badge_title, division, division_place,
    payout_cents
  )
  select
    p_event_id, p_distance_id, b.user_id, b.entry_id, b.result_id, b.badge_key, b.badge_title, b.division,
    b.division_place, b.payout_cents
  from jsonb_to_recordset(p_publication->'badges') as b(
    user_id uuid, entry_id uuid, result_id uuid, badge_key text, badge_title text, division text,
    division_place integer, payout_cents integer
  );

  insert into published_prize_awards (
    id, result_id, event_id, distance_id, category, division, place, award_order, prize_name,
    retail_value_cents, show_retail_value, show_total_award_value, published_at
  )
  select
    p.id, p.result_id, p_event_id, p_distance_id, p.category, p.division, p.place, p.award_order, p.prize_name,
    p.retail_value_cents, p.show_retail_value, p.show_total_award_value, v_published_at
  from jsonb_to_recordset(v_prizes) as p(
    id uuid, result_id uuid, category text, division text, place integer, award_order integer, prize_name text,
    retail_value_cents integer, show_retail_value boolean, show_total_award_value boolean
  );

  -- Cost and pickup status stay in their own private table.
  insert into prize_award_fulfillment (
    award_id, cost_cents, status, fulfilled_at, fulfilled_by, note, updated_at
  )
  select
    p.id, p.cost_cents, coalesce(k.status, 'awaiting_pickup'), k.fulfilled_at, k.fulfilled_by, k.note,
    v_published_at
  from jsonb_to_recordset(v_prizes) as p(id uuid, cost_cents integer)
  left join jsonb_to_recordset(v_kept_pickups) as k(
    next_id uuid, status text, fulfilled_at timestamptz, fulfilled_by uuid, note text
  ) on k.next_id = p.id;

  -- `source` is the older name for `category` and is still required on production.
  insert into wallet_ledger (user_id, amount_cents, category, source, label, metadata, related_entry_id)
  select w.user_id, w.amount_cents, w.category, w.category, w.label, w.metadata, w.related_entry_id
  from jsonb_to_recordset(p_publication->'wallet_credits') as w(
    user_id uuid, amount_cents bigint, category text, label text, metadata jsonb, related_entry_id uuid
  );

  insert into distance_financial_snapshots (
    distance_id, event_id, promoter_id, published_at, entry_count, gross_pot_cents, processing_fee_cents,
    shootout_fund_cents, pr_holding_cents, producer_cents, peer_racing_org_cents, racers_pot_cents,
    total_runner_payout_cents, checks_paid_count, prize_cost_cents, prize_retail_value_cents,
    prize_award_count, cash_payout_mode, guaranteed_cash_payout_cents, company_funded_cash_shortfall_cents
  )
  select
    p_distance_id, p_event_id, s.promoter_id, v_published_at, s.entry_count, s.gross_pot_cents,
    s.processing_fee_cents, s.shootout_fund_cents, s.pr_holding_cents, s.producer_cents, s.peer_racing_org_cents,
    s.racers_pot_cents, s.total_runner_payout_cents, s.checks_paid_count, s.prize_cost_cents,
    s.prize_retail_value_cents, s.prize_award_count, s.cash_payout_mode, s.guaranteed_cash_payout_cents,
    s.company_funded_cash_shortfall_cents
  from jsonb_to_record(p_publication->'snapshot') as s(
    promoter_id uuid, entry_count integer, gross_pot_cents bigint, processing_fee_cents bigint,
    shootout_fund_cents bigint, pr_holding_cents bigint, producer_cents bigint, peer_racing_org_cents bigint,
    racers_pot_cents bigint, total_runner_payout_cents bigint, checks_paid_count integer, prize_cost_cents bigint,
    prize_retail_value_cents bigint, prize_award_count integer, cash_payout_mode text,
    guaranteed_cash_payout_cents bigint, company_funded_cash_shortfall_cents bigint
  )
  on conflict (distance_id) do update set
    event_id = excluded.event_id,
    promoter_id = excluded.promoter_id,
    published_at = excluded.published_at,
    entry_count = excluded.entry_count,
    gross_pot_cents = excluded.gross_pot_cents,
    processing_fee_cents = excluded.processing_fee_cents,
    shootout_fund_cents = excluded.shootout_fund_cents,
    pr_holding_cents = excluded.pr_holding_cents,
    producer_cents = excluded.producer_cents,
    peer_racing_org_cents = excluded.peer_racing_org_cents,
    racers_pot_cents = excluded.racers_pot_cents,
    total_runner_payout_cents = excluded.total_runner_payout_cents,
    checks_paid_count = excluded.checks_paid_count,
    prize_cost_cents = excluded.prize_cost_cents,
    prize_retail_value_cents = excluded.prize_retail_value_cents,
    prize_award_count = excluded.prize_award_count,
    cash_payout_mode = excluded.cash_payout_mode,
    guaranteed_cash_payout_cents = excluded.guaranteed_cash_payout_cents,
    company_funded_cash_shortfall_cents = excluded.company_funded_cash_shortfall_cents;

  insert into shootout_fund_ledger (event_id, distance_id, promoter_id, fraction, entry_count, amount_cents, created_at)
  select p_event_id, p_distance_id, f.promoter_id, f.fraction, f.entry_count, f.amount_cents, v_published_at
  from jsonb_to_record(p_publication->'shootout') as f(
    promoter_id uuid, fraction numeric, entry_count integer, amount_cents bigint
  )
  on conflict (distance_id) do update set
    event_id = excluded.event_id,
    promoter_id = excluded.promoter_id,
    fraction = excluded.fraction,
    entry_count = excluded.entry_count,
    amount_cents = excluded.amount_cents,
    created_at = excluded.created_at;

  update distances set results_published_at = v_published_at where id = p_distance_id;
  perform refresh_event_results_published(p_event_id);
end;
$$;

create or replace function public.unpublish_distance_results(
  p_event_id uuid,
  p_distance_id uuid,
  p_replace_completed_prizes boolean default false
) returns void
language plpgsql
set search_path = public
as $$
begin
  perform clear_published_distance(p_event_id, p_distance_id, '[]'::jsonb, p_replace_completed_prizes);
  delete from shootout_fund_ledger where distance_id = p_distance_id;
  delete from distance_financial_snapshots where distance_id = p_distance_id;
  update distances set results_published_at = null where id = p_distance_id;
  perform refresh_event_results_published(p_event_id);
end;
$$;

-- Server only. These run with the caller's own rights, so row security still applies on top.
revoke all on function public.clear_published_distance(uuid, uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.refresh_event_results_published(uuid) from public, anon, authenticated;
revoke all on function public.publish_distance_results(uuid, uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.unpublish_distance_results(uuid, uuid, boolean) from public, anon, authenticated;

grant execute on function public.clear_published_distance(uuid, uuid, jsonb, boolean) to service_role;
grant execute on function public.refresh_event_results_published(uuid) to service_role;
grant execute on function public.publish_distance_results(uuid, uuid, jsonb, boolean) to service_role;
grant execute on function public.unpublish_distance_results(uuid, uuid, boolean) to service_role;

notify pgrst, 'reload schema';
