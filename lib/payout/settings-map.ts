import { parsePayoutFormat } from "./formats";
import { resolveTeamCount } from "./team-count";
import type { DistancePayoutSettingsRow, PayoutBracketId, PayoutCalculationInput } from "./types";

const PEER_TEAM_NAMES = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"] as const;

function divisionLabelsForCount(count: number): string[] {
  const c = Math.min(5, Math.max(1, Math.floor(count)));
  return [...PEER_TEAM_NAMES.slice(0, c)];
}

export function payoutSettingsToCalculationInput(
  row: DistancePayoutSettingsRow,
  live: { entryCount: number; entryFeeCents: number; femaleEntryCount?: number; militaryEntryCount?: number },
): PayoutCalculationInput {
  const labels = row.division_labels;
  const femaleSch = row.female_incentive_schedule_mode === "manual" ? "manual" : "auto";
  const militarySch = row.military_incentive_schedule_mode === "manual" ? "manual" : "auto";
  const entryCount = row.marketing_entry_count ?? row.entry_count_override ?? live.entryCount;
  return {
    cashPayoutsEnabled: row.cash_payouts_enabled !== false,
    payoutFormat: parsePayoutFormat(row.payout_format),
    entryFeeTopUp: row.entry_fee_top_up === true,
    cashPayoutMode: row.cash_payout_mode ?? "entry_based",
    guaranteedCashPayoutCents: row.guaranteed_cash_payout_cents ?? 0,
    entryCount,
    entryFeeCents: row.marketing_entry_fee_cents ?? row.entry_fee_cents_override ?? live.entryFeeCents,
    processingFeeFraction: Number(row.processing_fee_fraction),
    shootoutFraction: Number(row.shootout_fraction ?? 0),
    prHoldingFraction: Number(row.pr_holding_fraction),
    producerFractionOfPrHolding: Number(row.producer_fraction_of_pr_holding),
    trueAddedMoneyCents: row.true_added_money_cents,
    femaleIncentiveFromRacersPotCents: Math.max(0, Math.round(Number(row.female_incentive_cents ?? 0))),
    militaryIncentiveFromRacersPotCents: Math.max(0, Math.round(Number(row.military_incentive_cents ?? 0))),
    eliteDivisionCarveFromPoolCents: row.elite_division_carve_cents,
    // No finishers yet, so an automatic count is estimated from the modeled field.
    divisionCount: resolveTeamCount(row, entryCount),
    eliteDivisionIndex: row.elite_division_index,
    scheduleMode: row.schedule_mode,
    manualBracket: row.manual_bracket ?? undefined,
    placesToPay: row.places_to_pay,
    divisionLabels: Array.isArray(labels) ? labels.map(String) : undefined,
    femaleIncentiveDivisionCount: Math.min(
      5,
      Math.max(1, Math.floor(Number(row.female_incentive_division_count ?? 1))),
    ),
    // Incentive pools always pay the full schedule column (the column's holes define payout depth).
    femaleIncentivePlacesToPay: 12,
    femaleIncentiveDivisionLabels: divisionLabelsForCount(
      Number(row.female_incentive_division_count ?? 1),
    ),
    militaryIncentiveDivisionCount: Math.min(
      5,
      Math.max(1, Math.floor(Number(row.military_incentive_division_count ?? 1))),
    ),
    militaryIncentivePlacesToPay: 12,
    militaryIncentiveDivisionLabels: divisionLabelsForCount(
      Number(row.military_incentive_division_count ?? 1),
    ),
    femaleIncentiveScheduleMode: femaleSch,
    femaleIncentiveManualBracket: (row.female_incentive_manual_bracket ?? undefined) as
      | PayoutBracketId
      | undefined,
    femaleIncentiveBracketEntryCount: Math.max(
      0,
      Math.floor(row.marketing_female_entry_count ?? live.femaleEntryCount ?? 0),
    ),
    militaryIncentiveScheduleMode: militarySch,
    militaryIncentiveManualBracket: (row.military_incentive_manual_bracket ?? undefined) as
      | PayoutBracketId
      | undefined,
    militaryIncentiveBracketEntryCount: Math.max(
      0,
      Math.floor(row.marketing_military_entry_count ?? live.militaryEntryCount ?? 0),
    ),
  };
}

export function defaultDistancePayoutSettings(distanceId: string): Omit<DistancePayoutSettingsRow, "updated_at"> {
  return {
    distance_id: distanceId,
    cash_payouts_enabled: true,
    payout_format: "even",
    entry_fee_top_up: true,
    cash_payout_mode: "entry_based",
    guaranteed_cash_payout_cents: 0,
    marketing_entry_count: null,
    marketing_entry_fee_cents: null,
    marketing_female_entry_count: null,
    marketing_military_entry_count: null,
    processing_fee_fraction: 0.04,
    shootout_fraction: 0,
    pr_holding_fraction: 0.5,
    producer_fraction_of_pr_holding: 0.5,
    true_added_money_cents: 0,
    female_incentive_cents: 0,
    military_incentive_cents: 0,
    female_incentive_division_count: 1,
    female_incentive_places_to_pay: 12,
    military_incentive_division_count: 1,
    military_incentive_places_to_pay: 12,
    female_incentive_schedule_mode: "auto",
    female_incentive_manual_bracket: null,
    military_incentive_schedule_mode: "auto",
    military_incentive_manual_bracket: null,
    elite_division_carve_cents: 0,
    division_count: 5,
    team_count_mode: "auto",
    elite_division_index: 0,
    schedule_mode: "auto",
    manual_bracket: null,
    places_to_pay: 12,
    division_labels: null,
    entry_count_override: null,
    entry_fee_cents_override: null,
  };
}

/** @deprecated Use defaultDistancePayoutSettings */
export const defaultPayoutSettingsRow = defaultDistancePayoutSettings;
