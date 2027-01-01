/**
 * Checks for the result page and team reveal logic. No database needed.
 * Run: npm run result-story:check
 */

import assert from "node:assert/strict";

import { buildChampions, buildFieldChart, buildRivals, formatGap, placeWithin, type StoryRunner } from "../../lib/result-story/build";
import { milesFromLabel, pacePerMile } from "../../lib/result-story/pace";
import { sampleStory } from "../../lib/result-story/sample";

const near = (a: number | null, b: number) => assert.ok(a != null && Math.abs(a - b) < 0.01, `${a} should be ${b}`);
near(milesFromLabel("10 mile"), 10);
near(milesFromLabel("5K"), 3.107);
near(milesFromLabel("50 Miler"), 50);
near(milesFromLabel("Kids Run 1 mile"), 1);
near(milesFromLabel("Half Marathon"), 13.11);
near(milesFromLabel("Marathon"), 26.22);
for (const unknown of ["Black Hills 100", "Fun Run", "", "6 hour", "Marathon Relay"]) {
  assert.equal(milesFromLabel(unknown), null, unknown);
}
assert.equal(pacePerMile(6_138_000, "10 mile"), "10:14");
assert.equal(pacePerMile(6_138_000, "Fun Run"), null);

assert.equal(formatGap(-73_000), "1 min 13 sec ahead");
assert.equal(formatGap(13_000), "13 sec back");
assert.equal(formatGap(200), "same time");
assert.equal(formatGap(3_720_000), "1 hr 2 min back");

const TEAMS = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"];
function makeField(n: number, teams = TEAMS): StoryRunner[] {
  const perTeam = Math.ceil(n / teams.length);
  return Array.from({ length: n }, (_, i) => ({
    id: `r${i}`,
    firstName: "R",
    lastName: String(i),
    // The last finisher is far behind everyone else.
    finishTimeMs: i === n - 1 && n > 5 ? 90_000_000 : 4_000_000 + i * 20_000,
    overallRank: i + 1,
    team: teams[Math.floor(i / perTeam)],
    teamPlace: (i % perTeam) + 1,
  }));
}

for (const n of [1, 2, 5, 6, 40, 100, 400, 3000]) {
  const field = makeField(n, n < 5 ? ["Alpha"] : TEAMS);
  for (const you of [field[0], field[Math.floor(n / 2)], field[n - 1]]) {
    const chart = buildFieldChart(field, you.id);
    assert.equal(chart.teams.reduce((s, t) => s + t.runners, 0), n);
    const at = chart.you!;
    assert.equal(chart.columns[at.column].team, you.team, "you sit on your own team");
    assert.ok(at.dot < chart.columns[at.column].dots, "your dot is in the chart");
    if (chart.runnersPerDot === 1) {
      const before = chart.columns.slice(0, at.column).filter((c) => c.team === you.team);
      assert.equal(before.reduce((s, c) => s + c.dots, 0) + at.dot + 1, you.teamPlace, "your dot is your team place");
    }
    assert.ok(Math.max(...chart.columns.map((c) => c.dots)) <= 40);
    if (chart.runnersPerDot === 1) assert.equal(chart.columns.reduce((s, c) => s + c.dots, 0), n, "a dot per runner");

    const rivals = buildRivals(field, you.id);
    const teamSize = field.filter((f) => f.team === you.team).length;
    assert.equal(rivals.length, teamSize < 2 ? 0 : Math.min(5, teamSize));
    if (rivals.length) assert.equal(rivals.filter((r) => r.isYou).length, 1);
  }
  assert.ok(buildChampions(field).every((c) => field.find((f) => f.id === c.id)!.teamPlace === 1));
}
assert.deepEqual(buildFieldChart([], "x").columns, []);

const story = sampleStory();
assert.equal(story.teamPlaceText, "3rd");
assert.equal(story.teamSize, 27);
assert.deepEqual(story.rivals.map((r) => r.place), [1, 2, 3, 4, 5]);
assert.equal(story.champions.length, 5);
assert.deepEqual(
  story.places.map((p) => `${p.placeText} ${p.label} ${p.ofText}`),
  ["29th Overall of 100 finishers", "15th Female of 50", "5th Military of 15"],
);
assert.equal(placeWithin(makeField(10), "not there"), null);

console.log("Result page and team reveal checks passed.");
