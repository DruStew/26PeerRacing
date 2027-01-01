/**
 * Turns a published field into what the result page and team reveal show:
 * the dot chart, the runners around you, and each team's champion.
 * No database or React here so it can be checked on its own.
 */

export type StoryRunner = {
  id: string;
  firstName: string;
  lastName: string;
  finishTimeMs: number | null;
  overallRank: number | null;
  team: string | null;
  teamPlace: number | null;
  /** In the race's female or military incentive, when it has one. */
  inFemalePool?: boolean;
  inMilitaryPool?: boolean;
};

export type FieldChart = {
  /** Left to right, fastest first. `dots` is the column's height. */
  columns: { team: string; dots: number }[];
  /** Your dot: `dot` counts up from the bottom of the column, which fills in finish order. */
  you: { column: number; dot: number; place: number | null } | null;
  teams: { team: string; runners: number }[];
  /** How many runners one dot stands for (1 until the field gets very big). */
  runnersPerDot: number;
};

export type Rival = {
  id: string;
  name: string;
  place: number;
  finishTimeMs: number;
  /** Their time minus yours. Negative means they finished ahead. */
  gapMs: number;
  isYou: boolean;
};

export type Champion = { id: string; team: string; name: string; finishTimeMs: number | null };

type TimedRunner = StoryRunner & { finishTimeMs: number; team: string };

const MAX_COLUMN_DOTS = 40;

export const fullName = (r: { firstName: string; lastName: string }) =>
  `${r.firstName} ${r.lastName}`.trim() || "Runner";

/** Teams in finish order, each with its runners in finish order. */
function groupByTeam(field: StoryRunner[]): [string, TimedRunner[]][] {
  const timed = field
    .filter((r): r is TimedRunner => r.team != null && r.finishTimeMs != null)
    .sort((a, b) => a.finishTimeMs - b.finishTimeMs || (a.teamPlace ?? 0) - (b.teamPlace ?? 0));
  const teams = new Map<string, TimedRunner[]>();
  for (const r of timed) {
    const runners = teams.get(r.team);
    if (runners) runners.push(r);
    else teams.set(r.team, [r]);
  }
  return [...teams.entries()];
}

export function buildFieldChart(field: StoryRunner[], yourId: string): FieldChart {
  const teams = groupByTeam(field);
  const times = teams.flatMap(([, rs]) => rs.map((r) => r.finishTimeMs)).sort((a, b) => a - b);
  if (times.length === 0) return { columns: [], you: null, teams: [], runnersPerDot: 1 };

  // Size columns off the middle 96% of the field so one very long finish can't flatten the shape.
  const lo = times[Math.floor((times.length - 1) * 0.02)];
  const hi = times[Math.ceil((times.length - 1) * 0.98)];
  const target = Math.min(48, Math.max(6, Math.round(Math.sqrt(times.length) * 2)));
  const width = Math.max(1, (hi - lo) / target);
  const clamp = (t: number) => Math.min(hi, Math.max(lo, t));

  const raw: { team: string; runners: number }[] = [];
  let you: { column: number; ahead: number; place: number | null } | null = null;
  for (const [team, runners] of teams) {
    const start = clamp(runners[0].finishTimeMs);
    const end = clamp(runners[runners.length - 1].finishTimeMs);
    const count = Math.max(1, Math.round((end - start) / width));
    const step = Math.max(1, (end - start) / count);
    const cols = Array.from({ length: count }, () => ({ team, runners: 0 }));
    for (const r of runners) {
      const at = Math.min(count - 1, Math.floor((clamp(r.finishTimeMs) - start) / step));
      if (r.id === yourId) you = { column: raw.length + at, ahead: cols[at].runners, place: r.teamPlace };
      cols[at].runners += 1;
    }
    raw.push(...cols);
  }

  const runnersPerDot = Math.max(1, Math.ceil(Math.max(...raw.map((c) => c.runners)) / MAX_COLUMN_DOTS));
  return {
    columns: raw.map((c) => ({ team: c.team, dots: Math.ceil(c.runners / runnersPerDot) })),
    you: you && { column: you.column, dot: Math.floor(you.ahead / runnersPerDot), place: you.place },
    teams: teams.map(([team, runners]) => ({ team, runners: runners.length })),
    runnersPerDot,
  };
}

/** Your place among one group of finishers, such as everyone in the female incentive. Null if you aren't in it. */
export function placeWithin(group: StoryRunner[], yourId: string): { place: number; of: number } | null {
  const you = group.find((r) => r.id === yourId);
  if (you?.overallRank == null) return null;
  const yourRank = you.overallRank;
  return { place: 1 + group.filter((r) => r.overallRank != null && r.overallRank < yourRank).length, of: group.length };
}

/** You and the closest finishers on your team: up to `size` runners, two ahead where possible. */
export function buildRivals(field: StoryRunner[], yourId: string, size = 5): Rival[] {
  const you = field.find((r) => r.id === yourId);
  if (!you?.team || you.finishTimeMs == null || you.teamPlace == null) return [];
  const yourTime = you.finishTimeMs;
  const team = field
    .filter((r) => r.team === you.team && r.finishTimeMs != null && r.teamPlace != null)
    .sort((a, b) => a.teamPlace! - b.teamPlace!);
  if (team.length < 2) return [];
  const at = team.findIndex((r) => r.id === yourId);
  const start = Math.max(0, Math.min(at - Math.floor(size / 2), team.length - size));
  return team.slice(start, start + size).map((r) => ({
    id: r.id,
    name: fullName(r),
    place: r.teamPlace!,
    finishTimeMs: r.finishTimeMs!,
    gapMs: r.finishTimeMs! - yourTime,
    isYou: r.id === yourId,
  }));
}

export function buildChampions(field: StoryRunner[]): Champion[] {
  return groupByTeam(field).map(([team, runners]) => {
    const first = runners.find((r) => r.teamPlace === 1) ?? runners[0];
    return { id: first.id, team, name: fullName(first), finishTimeMs: first.finishTimeMs };
  });
}

/** "26 sec ahead", "1 min 13 sec back", or "same time". */
export function formatGap(gapMs: number): string {
  const total = Math.round(Math.abs(gapMs) / 1000);
  if (total === 0) return "same time";
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const parts = h > 0 ? [`${h} hr`, m ? `${m} min` : ""] : [m ? `${m} min` : "", s ? `${s} sec` : ""];
  return `${parts.filter(Boolean).join(" ")} ${gapMs < 0 ? "ahead" : "back"}`;
}
