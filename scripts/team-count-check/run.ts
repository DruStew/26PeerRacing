/**
 * Checks for team counts, empty teams, and runners in the same second. No database needed.
 * Run: npm run team-count:check
 */

import assert from "node:assert/strict";

import { matchPrizes } from "../../lib/prizes/match";
import type { PrizeRule } from "../../lib/prizes/types";
import { defaultDistancePayoutSettings, payoutSettingsToCalculationInput } from "../../lib/payout/settings-map";
import { teamsForFinishers } from "../../lib/payout/team-count";
import type { DistancePayoutSettingsRow } from "../../lib/payout/types";
import {
  computeConsoleResults,
  DIVISION_NAMES,
  prizeAndTieWarnings,
  type FinisherInput,
} from "../../lib/results-console/compute";

const runner = (i: number, timeMs: number): FinisherInput => ({
  id: `r${i}`,
  bib: String(i),
  first: "Runner",
  last: String(i),
  age: 40,
  sex: i % 2 ? "Female" : "Male",
  timeS: Math.round(timeMs / 1000),
  timeMs,
  military: false,
});

function run(rows: FinisherInput[], over: Partial<DistancePayoutSettingsRow> = {}, entries = rows.length) {
  const r = computeConsoleResults({
    rows,
    settings: { ...defaultDistancePayoutSettings("d"), updated_at: "", ...over },
    distanceId: "d",
    liveFeeCents: 5000,
    registeredEntryCount: entries,
    minPercentile: 5,
    maxPercentile: 95,
  });
  if ("error" in r) throw new Error(r.error);
  return r;
}

/** Repeatable random numbers, so a failure can be reproduced. */
let seed = 42;
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const field = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const normal = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    return runner(i, Math.round(3_600_000 * Math.exp(0.22 * normal)));
  });

// The rule, at every edge.
for (const [finishers, teams] of [[4, 1], [5, 2], [19, 2], [20, 2], [21, 3], [29, 3], [30, 4], [74, 4], [75, 5], [900, 5]]) {
  assert.equal(teamsForFinishers(finishers), teams, `${finishers} finishers`);
  assert.equal(run(field(finishers)).teamCount, teams, `${finishers} finishers, full run`);
}

// 30 entries with 10 DNFs is a 20-finisher race. The pot still comes from all 30 entries.
const dnfs = run(field(20), {}, 30);
assert.equal(dnfs.teamCount, 2);
assert.equal(dnfs.potEntryCount, 30);

// The producer's own number wins, and a row saved before this setting keeps its number.
assert.equal(run(field(20), { team_count_mode: "manual", division_count: 4 }).teamCount, 4);
assert.equal(run(field(20), { team_count_mode: undefined, division_count: 5 }).teamCount, 5);

// The example from the bug report: nobody ran a Charlie time, so the next runner belongs in Delta.
// Checked on random fields against the plain definition: your team is the last line you reached.
let skippedTeams = 0;
for (let i = 0; i < 1500; i++) {
  const r = run(field(6 + (i % 20)), { team_count_mode: "manual", division_count: 2 + (i % 4) });
  const lines = r.main.divisionsH;
  const expected = new Map<string, string[]>();
  for (const e of r.entries) {
    const team = DIVISION_NAMES[lines.filter((line, k) => k === 0 || e.timeH() >= line).length - 1];
    expected.set(team, [...(expected.get(team) ?? []), e.id]);
  }
  for (const team of DIVISION_NAMES) {
    assert.deepEqual((r.main.winners.get(team) ?? []).map((e) => e.id), expected.get(team) ?? [], `race ${i}, ${team}`);
  }
  const sizes = [...r.main.winners.values()].map((w) => w.length);
  if (sizes.includes(0)) {
    skippedTeams++;
    assert.ok(r.warnings.some((w) => w.startsWith("Nobody finished in")), "an empty team is pointed out");
  }
}
assert.ok(skippedTeams > 50, "the random fields really include empty teams");

// Same second: the faster runner is ahead, whatever order the file lists them in.
const slow = Array.from({ length: 18 }, (_, i) => runner(10 + i, 3_000_000 + i * 60_000));
for (const rows of [[runner(1, 2_500_400), runner(2, 2_500_100), ...slow], [runner(2, 2_500_100), runner(1, 2_500_400), ...slow]]) {
  const r = run(rows);
  assert.deepEqual(r.entries.slice(0, 2).map((e) => e.id), ["r2", "r1"]);
  assert.deepEqual(r.main.winners.get("Alpha")!.slice(0, 2).map((e) => e.id), ["r2", "r1"]);
  assert.equal(prizeAndTieWarnings(r, [], []).length, 0);
}
// A true tie for a bigger check is flagged for the producer. One that decides nothing is not.
const tied = (rows: FinisherInput[], prizes: PrizeRule[] = [], over = {}) => {
  const r = run(rows, over);
  return prizeAndTieWarnings(r, matchPrizes(prizes, "main", r.main.winners), prizes).length;
};
assert.equal(tied([runner(1, 2_500_000), runner(2, 2_500_000), ...slow]), 1);
assert.equal(tied([runner(1, 2_500_000), runner(2, 2_600_000), ...slow, runner(50, 4_020_000)]), 0);
// A tie for a prize is flagged too, and so is a prize for a team the race ended up without.
const prize = (division: string | null): PrizeRule => ({
  category: "main", division, place: 1, sort_order: 0, prize_name: "Cooler", cost_cents: 0, retail_value_cents: 100,
});
const noCash = { cash_payouts_enabled: false };
const tie = [runner(1, 2_500_000), runner(2, 2_500_000), ...slow];
assert.equal(tied(tie, [], noCash), 0);
assert.equal(tied(tie, [prize(null)], noCash), 1);
assert.equal(tied(slow, [prize("Bravo"), prize("Delta")], noCash), 1);

// Event pages estimate the count from the modeled field.
const modeled = (over: Partial<DistancePayoutSettingsRow>) =>
  payoutSettingsToCalculationInput(
    { ...defaultDistancePayoutSettings("d"), updated_at: "", marketing_entry_count: 40, ...over },
    { entryCount: 0, entryFeeCents: 5000 },
  ).divisionCount;
assert.equal(modeled({}), 4);
assert.equal(modeled({ team_count_mode: "manual", division_count: 3 }), 3);

console.log("Team count, empty team, and same-second checks passed.");
