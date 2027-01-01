/**
 * Checks for the payout formats, entry-fee top-up, and prize matching. No database needed.
 * Run: npm run payout:check
 */

import assert from "node:assert/strict";

import { calculateEventPayout } from "../../lib/payout/calculate";
import { estimateTeamSizes, placesForTeamSize, topUpToEntryFee } from "../../lib/payout/formats";
import { defaultDistancePayoutSettings } from "../../lib/payout/settings-map";
import type { DistancePayoutSettingsRow, PayoutCalculationInput } from "../../lib/payout/types";
import { matchPrizes } from "../../lib/prizes/match";
import type { PrizeRule } from "../../lib/prizes/types";
import { computeConsoleResults, type FinisherInput } from "../../lib/results-console/compute";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const dollars = (cents: number) => Math.round(cents / 100);

// The approved example: 100 runners at $65, $5,200 purse, $500 of it to Alpha.
const example: PayoutCalculationInput = {
  entryCount: 100,
  entryFeeCents: 6500,
  processingFeeFraction: 0,
  prHoldingFraction: 1,
  producerFractionOfPrHolding: 0.5,
  trueAddedMoneyCents: 520_000,
  femaleIncentiveFromRacersPotCents: 0,
  militaryIncentiveFromRacersPotCents: 0,
  femaleIncentiveDivisionCount: 1,
  femaleIncentivePlacesToPay: 12,
  femaleIncentiveScheduleMode: "auto",
  femaleIncentiveBracketEntryCount: 0,
  militaryIncentiveDivisionCount: 1,
  militaryIncentivePlacesToPay: 12,
  militaryIncentiveScheduleMode: "auto",
  militaryIncentiveBracketEntryCount: 0,
  eliteDivisionCarveFromPoolCents: 50_000,
  divisionCount: 5,
  eliteDivisionIndex: 0,
  scheduleMode: "auto",
  placesToPay: 12,
  entryFeeTopUp: true,
};

const even = calculateEventPayout({ ...example, payoutFormat: "even" });
const teamSize = calculateEventPayout({ ...example, payoutFormat: "team_size" });
assert.deepEqual(even.divisions.map((d) => dollars(d.poolCents)), [1440, 940, 940, 940, 940]);
assert.deepEqual(teamSize.divisions.map((d) => dollars(d.poolCents)), [970, 752, 1269, 1504, 705]);
assert.deepEqual(teamSize.divisions.map((d) => dollars(d.places[0].amountCents)), [485, 301, 379, 416, 282]);
for (const r of [even, teamSize]) {
  assert.equal(r.totalContestantPayoutsCents, 520_000, "every cent of the purse is paid");
  for (const d of r.divisions) {
    const paid = d.places.map((p) => p.amountCents).filter((a) => a > 0);
    assert.ok(paid.at(-1)! >= 6500, `${d.label} last check covers the entry fee`);
  }
}

// Leaving the new inputs out must pay exactly what the app paid before.
const legacy = calculateEventPayout({ ...example, entryFeeTopUp: undefined });
assert.deepEqual(
  legacy.divisions[1].places.slice(0, 6).map((p) => p.amountCents),
  [31020, 21620, 15980, 11280, 8460, 5640],
);

// Top-up: totals never change, order holds, and a thin pot pays the smaller check anyway.
assert.deepEqual(topUpToEntryFee([10000, 6000, 3000], 5000), [8000, 6000, 5000]);
assert.deepEqual(topUpToEntryFee([1200, 800], 5000), [1000, 1000]);
assert.deepEqual(topUpToEntryFee([9000], 10000), [9000]);
for (let i = 0; i < 5000; i++) {
  const n = 1 + (i % 12);
  const amounts = Array.from({ length: n }, (_, k) => Math.floor(((i * 7919 + k * 104729) % 50000) + 1)).sort(
    (a, b) => b - a,
  );
  const fee = (i * 37) % 20000;
  const out = topUpToEntryFee(amounts, fee);
  assert.equal(sum(out), sum(amounts));
  out.forEach((a, k) => assert.ok(k === 0 || a <= out[k - 1], `order ${amounts} -> ${out}`));
}

// Estimated team sizes always add up to the field, and paid places never exceed the team.
for (let runners = 0; runners <= 400; runners++) {
  for (let teams = 1; teams <= 5; teams++) assert.equal(sum(estimateTeamSizes(runners, teams)), runners);
  assert.ok(placesForTeamSize(runners) <= runners);
  for (const payoutFormat of ["even", "team_size"] as const) {
    const r = calculateEventPayout({ ...example, entryCount: runners, payoutFormat });
    assert.equal(r.totalContestantPayoutsCents, 520_000, `${payoutFormat} ${runners}`);
  }
}

// A team nobody landed on gets nothing, and its share stays in the purse.
const empty = calculateEventPayout({ ...example, payoutFormat: "team_size", teamSizes: [20, 0, 40, 30, 10] });
assert.equal(empty.divisions[1].poolCents, 0);
assert.equal(empty.totalContestantPayoutsCents, 520_000);

// Full results run: prizes land on the right runner, and prizes-only pays no cash at all.
const field: FinisherInput[] = Array.from({ length: 100 }, (_, i) => ({
  id: `r${i}`,
  bib: String(i + 1),
  first: "Runner",
  last: String(i + 1),
  age: 40,
  sex: i % 2 ? "Female" : "Male",
  timeS: Math.round(1200 + 14 * i + 260 * Math.sin((i / 100 - 0.5) * 3)),
  military: i % 7 === 0,
}));
const rule = (division: string | null, place: number, prize_name: string, cost_cents: number): PrizeRule => ({
  category: "main", division, place, sort_order: 0, prize_name, cost_cents, retail_value_cents: cost_cents * 2,
});
const prizes = [rule(null, 1, "Yeti cooler", 20000), rule("Bravo", 3, "Garmin watch", 16000), rule("Echo", 12, "Shoes", 9000)];
const run = (over: Partial<DistancePayoutSettingsRow>) => {
  const r = computeConsoleResults({
    rows: field,
    settings: { ...defaultDistancePayoutSettings("d"), updated_at: "", ...over },
    distanceId: "d",
    liveFeeCents: 6500,
    registeredEntryCount: 100,
    minPercentile: 5,
    maxPercentile: 95,
  });
  if ("error" in r) throw new Error(r.error);
  return r;
};

const prizesOnly = run({ cash_payouts_enabled: false, female_incentive_cents: 10000, elite_division_carve_cents: 5000 });
const cashRace = run({});
assert.equal(prizesOnly.totalMainPaidCents + prizesOnly.totalIncentivePaidCents, 0);
assert.equal(prizesOnly.racersPotCents, cashRace.racersPotCents, "the racers pot stays whole as the prize budget");
assert.equal(prizesOnly.producerCents, cashRace.producerCents, "the prize budget is not split with the producer");
const matches = matchPrizes(prizes, "main", prizesOnly.main.winners);
assert.equal(matches.length, 7, "a shared prize goes to every team");
const garmin = matches.find((m) => m.prize.prize_name === "Garmin watch")!;
assert.equal(garmin.winner?.id, prizesOnly.main.winners.get("Bravo")![2].id);
const [emptySpot] = matchPrizes([rule("Alpha", 2, "Hat", 0)], "main", new Map([["Alpha", ["only runner"]]]));
assert.equal(emptySpot.winner, null);

// A guaranteed purse pays out in full under both formats.
for (const payout_format of ["even", "team_size"] as const) {
  const r = run({ payout_format, cash_payout_mode: "guaranteed", guaranteed_cash_payout_cents: 750_000, female_incentive_cents: 50_000 });
  assert.equal(r.totalMainPaidCents + r.totalIncentivePaidCents, 750_000, `guaranteed ${payout_format}`);
}

const bySize = run({ payout_format: "team_size" });
assert.equal(bySize.totalMainPaidCents, bySize.racersPotCents, "team size pays out the whole racers pot");
for (const [team, runners] of bySize.main.winners) {
  assert.equal(bySize.payoutByDivision.get(team)!.runnerCount, runners.length);
  assert.equal(runners.filter((e) => e.payout > 0).length, placesForTeamSize(runners.length));
}

console.log("Payout format, top-up, and prize checks passed.");
