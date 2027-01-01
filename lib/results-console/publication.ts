import { randomUUID } from "node:crypto";

import { countChecksFromResults } from "@/lib/admin/load-finance-stats";
import type { ConsoleComputation } from "@/lib/results-console/compute";
import type { FinisherRow } from "@/lib/results-console/finishers";
import { rulesForPlacement, type PrizeCategory, type PrizeRule, type PrizeSettings } from "@/lib/prizes/types";

/**
 * Turns a computed race into the exact rows to store. The database function
 * `publish_distance_results` writes them all in one transaction, so every link between
 * them (badge to result, prize to result) is settled here, with ids made up front.
 */
export function buildPublication(
  comp: ConsoleComputation,
  finishers: FinisherRow[],
  race: {
    eventId: string;
    distanceId: string;
    eventName: string;
    distanceLabel: string;
    promoterId: string | null;
    publishedAt: string;
    prizeSettings: PrizeSettings | null;
    prizeRules: PrizeRule[];
  },
) {
  // Algorithm entries carry prId ?? entryId as their id.
  const finisherByAlgoId = new Map(finishers.map((f) => [f.id, f]));

  const placings = (winners: ConsoleComputation["main"]["winners"]) => {
    const byRunner = new Map<string, { division: string; place: number }>();
    for (const [division, runners] of winners) {
      runners.forEach((e, idx) => byRunner.set(e.id, { division, place: idx + 1 }));
    }
    return byRunner;
  };
  const mainPlacing = placings(comp.main.winners);
  const incentivePlacing = comp.incentives.map((pool) => placings(pool.result.winners));

  const badges: Record<string, unknown>[] = [];
  const walletCredits: Array<{ user_id: string; amount_cents: number } & Record<string, unknown>> = [];
  const prizes: Array<{ cost_cents: number; retail_value_cents: number } & Record<string, unknown>> = [];

  const results = comp.entries.map((e) => {
    const f = finisherByAlgoId.get(e.id);
    const placing = mainPlacing.get(e.id);
    const id = randomUUID();

    const row = {
      id,
      entry_id: f?.entryId ?? null,
      user_id: f?.userId ?? null,
      bib: e.bibNumber || null,
      first_name: e.firstName,
      last_name: e.lastName,
      finish_time_ms: f?.timeMs ?? e.timeS * 1000,
      overall_rank: e.overallRank,
      division: placing?.division ?? null,
      division_place: placing?.place ?? null,
      payout_cents: Math.round(e.payout),
      female_incentive_division: null as string | null,
      female_incentive_place: null as number | null,
      female_incentive_payout_cents: 0,
      military_incentive_division: null as string | null,
      military_incentive_place: null as number | null,
      military_incentive_payout_cents: 0,
    };

    // Runners with an account get a badge for their team, and one for each incentive they were paid in.
    const awardBadge = (key: string, title: string, division: string, place: number, payout: number) => {
      if (!f?.userId) return;
      badges.push({
        user_id: f.userId,
        entry_id: f.entryId,
        result_id: id,
        badge_key: key,
        badge_title: title,
        division,
        division_place: place,
        payout_cents: payout,
      });
    };
    const awardPrizes = (category: PrizeCategory, division: string, place: number) => {
      if (!race.prizeSettings?.[`${category}_prizes_enabled`]) return;
      rulesForPlacement(race.prizeRules, category, division, place).forEach((rule, awardOrder) =>
        prizes.push({
          id: randomUUID(),
          result_id: id,
          entry_id: f?.entryId ?? null,
          category,
          division,
          place,
          award_order: awardOrder,
          prize_name: rule.prize_name,
          cost_cents: rule.cost_cents,
          retail_value_cents: rule.retail_value_cents,
          show_retail_value: race.prizeSettings?.show_individual_retail_values === true,
          show_total_award_value: race.prizeSettings?.show_total_award_value !== false,
        }),
      );
    };
    if (placing) {
      awardPrizes("main", placing.division, placing.place);
      awardBadge(
        `division_${placing.division.toLowerCase()}`,
        `Team ${placing.division}`,
        placing.division,
        placing.place,
        row.payout_cents,
      );
    }

    let wonCents = row.payout_cents;
    comp.incentives.forEach((pool, i) => {
      const payout = Math.round(e.getIncentivePayout(i));
      wonCents += payout;
      const ip = incentivePlacing[i].get(e.id);
      if (!ip) return;
      awardPrizes(pool.key, ip.division, ip.place);
      if (pool.key === "female") {
        row.female_incentive_division = ip.division;
        row.female_incentive_place = ip.place;
        row.female_incentive_payout_cents = payout;
      } else {
        row.military_incentive_division = ip.division;
        row.military_incentive_place = ip.place;
        row.military_incentive_payout_cents = payout;
      }
      if (payout > 0) {
        awardBadge(
          `${pool.key}_incentive`,
          pool.key === "female" ? "Female Incentive" : "Military Incentive",
          ip.division,
          ip.place,
          payout,
        );
      }
    });

    if (f?.userId && wonCents > 0) {
      walletCredits.push({
        user_id: f.userId,
        amount_cents: wonCents,
        category: "race_payout",
        label: `Race winnings — ${race.eventName} · ${race.distanceLabel}`,
        metadata: { event_id: race.eventId, distance_id: race.distanceId, result_id: id },
        related_entry_id: f.entryId,
      });
    }
    return row;
  });

  const racersPaid = walletCredits.length;
  const walletCreditedCents = walletCredits.reduce((sum, c) => sum + c.amount_cents, 0);

  // The producer's cut is its own category, so it never counts as race winnings.
  const promoterCreditedCents = race.promoterId ? Math.max(0, Math.round(comp.producerCents)) : 0;
  if (race.promoterId && promoterCreditedCents > 0) {
    walletCredits.push({
      user_id: race.promoterId,
      amount_cents: promoterCreditedCents,
      category: "promoter_event_earnings",
      label: `Event earnings — ${race.eventName} · ${race.distanceLabel}`,
      metadata: { event_id: race.eventId, distance_id: race.distanceId },
      related_entry_id: null,
    });
  }

  const prizeCostCents = prizes.reduce((sum, p) => sum + p.cost_cents, 0);
  const prizeRetailValueCents = prizes.reduce((sum, p) => sum + p.retail_value_cents, 0);

  return {
    /** Sent to the database as is. */
    publication: {
      published_at: race.publishedAt,
      results,
      badges,
      prizes,
      wallet_credits: walletCredits,
      snapshot: {
        promoter_id: race.promoterId,
        entry_count: comp.potEntryCount,
        gross_pot_cents: comp.grossPotCents,
        processing_fee_cents: comp.processingFeeCents,
        shootout_fund_cents: comp.shootoutFundCents,
        pr_holding_cents: comp.prHoldingCents,
        producer_cents: comp.producerCents,
        peer_racing_org_cents: comp.peerRacingOrgCents,
        racers_pot_cents: comp.racersPotCents,
        total_runner_payout_cents: comp.totalMainPaidCents + comp.totalIncentivePaidCents,
        checks_paid_count: countChecksFromResults(results),
        prize_cost_cents: prizeCostCents,
        prize_retail_value_cents: prizeRetailValueCents,
        prize_award_count: prizes.length,
        cash_payout_mode: comp.cashPayoutMode,
        guaranteed_cash_payout_cents: comp.guaranteedCashPayoutCents,
        company_funded_cash_shortfall_cents: comp.companyFundedCashShortfallCents,
      },
      shootout: {
        promoter_id: race.promoterId,
        fraction: comp.shootoutFraction,
        entry_count: comp.potEntryCount,
        amount_cents: comp.shootoutFundCents,
      },
    },
    /** What the results console shows the producer afterwards. */
    summary: {
      finishers: comp.finishers,
      resultsWritten: results.length,
      badgesAwarded: badges.length,
      totalMainPaidCents: comp.totalMainPaidCents,
      totalIncentivePaidCents: comp.totalIncentivePaidCents,
      shootoutFundCents: comp.shootoutFundCents,
      racersPaid,
      walletCreditedCents,
      promoterCreditedCents,
      prizeAwardsWritten: prizes.length,
      prizeCostCents,
      prizeRetailValueCents,
    },
  };
}
