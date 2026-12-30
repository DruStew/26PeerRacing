/**
 * Payout formats a producer can pick per race (distance):
 *
 * - `even`       Even Team Payouts (ETP): equal money to each team.
 * - `team_size`  Team Size Payouts (TSP): each team's money matches its share of the runners.
 * - `prizes`     Prizes only: no cash to runners, the prize list is the payout.
 *
 * The add-on (elite carve) is a flat dollar amount in both cash formats.
 */

import { PAYOUT_SPREAD_LOOKUP } from "@/lib/algorithm/master-calculator";

export const PAYOUT_FORMATS = ["even", "team_size", "prizes"] as const;
export type PayoutFormat = (typeof PAYOUT_FORMATS)[number];

export function parsePayoutFormat(value: unknown): PayoutFormat {
  return PAYOUT_FORMATS.includes(value as PayoutFormat) ? (value as PayoutFormat) : "even";
}

export const PAYOUT_FORMAT_NAMES: Record<PayoutFormat, string> = {
  even: "Even Team Payouts",
  team_size: "Team Size Payouts",
  prizes: "Prizes Only",
};

/** Share of each team that gets a check under Team Size Payouts. */
export const TEAM_SIZE_CASH_RATE = 0.25;

/** The schedule tables stop at 12 places. */
const MAX_PLACES = 12;

export function placesForTeamSize(runners: number): number {
  if (runners <= 0) return 0;
  return Math.min(MAX_PLACES, Math.max(1, Math.round(runners * TEAM_SIZE_CASH_RATE)));
}

export function spreadForPlaces(places: number): number[] {
  return places > 0 ? PAYOUT_SPREAD_LOOKUP[Math.min(MAX_PLACES, places)] : [];
}

/**
 * Typical team shares, fastest team first, used before a race when nobody knows the real sizes yet.
 * Five teams is the model's published split (10/16/27/32/15 per 100). Two to four teams are averages
 * from running the placement algorithm over the 12 sample races in `26_PR Program/input_datasets`.
 */
const TYPICAL_TEAM_SHARES: Record<number, number[]> = {
  1: [100],
  2: [40, 60],
  3: [30, 41, 29],
  4: [22, 29, 26, 23],
  5: [10, 16, 27, 32, 15],
};

/** Estimated runners per team for a field, always summing to `runners` (largest remainder). */
export function estimateTeamSizes(runners: number, teamCount: number): number[] {
  const shares = TYPICAL_TEAM_SHARES[Math.min(5, Math.max(1, Math.floor(teamCount)))];
  const total = Math.max(0, Math.floor(runners));
  const exact = shares.map((s) => (total * s) / 100);
  const sizes = exact.map(Math.floor);
  const left = total - sizes.reduce((a, b) => a + b, 0);
  exact
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
    .slice(0, left)
    .forEach(({ i }) => {
      sizes[i] += 1;
    });
  return sizes;
}

/**
 * Lift checks that are smaller than the entry fee, paid for by the same team's 1st-place check.
 * Money never crosses teams, 1st never drops below 2nd, and places keep their order. When the
 * pot is too thin to reach the fee, checks are lifted as far as 1st place can afford and no further.
 */
export function topUpToEntryFee(amounts: number[], entryFeeCents: number): number[] {
  const paid = amounts.filter((a) => a > 0).length;
  if (paid < 2 || entryFeeCents <= 0) return [...amounts];

  const first = amounts[0];
  const costAt = (level: number) =>
    amounts.slice(1, paid).reduce((sum, a) => sum + Math.max(0, level - a), 0);
  const affordable = (level: number) => first - costAt(level) >= Math.max(amounts[1], level);

  // Highest whole-cent floor, up to the fee, that 1st place can pay for.
  let lo = 0;
  let hi = Math.round(entryFeeCents);
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (affordable(mid)) lo = mid;
    else hi = mid - 1;
  }

  const cost = costAt(lo);
  return amounts.map((a, i) => {
    if (i === 0) return first - cost;
    return i < paid ? Math.max(a, lo) : a;
  });
}
