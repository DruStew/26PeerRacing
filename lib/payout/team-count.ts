/**
 * How many teams a race splits into. Only finishers count: entries, no-shows, and DNFs never do.
 * The producer can set the number by hand instead (`team_count_mode = "manual"`).
 */

export type TeamCountMode = "auto" | "manual";

/** Below this there aren't enough times to draw a line, so everyone is on one team, whatever the setting. */
export const MIN_FINISHERS = 5;

/** Fewest finishers for each team count, biggest first. */
const TEAM_COUNT_RULE = [
  { from: 75, teams: 5 },
  { from: 30, teams: 4 },
  { from: 21, teams: 3 },
  { from: MIN_FINISHERS, teams: 2 },
  { from: 1, teams: 1 },
] as const;

export const TEAM_COUNT_RULE_TEXT =
  "20 or fewer finishers make 2 teams, 21 to 29 make 3, 30 to 74 make 4, and 75 or more make 5. Fewer than 5 run as one team.";

/** With nobody to count yet (0), this is the smallest normal race: 2 teams. */
export function teamsForFinishers(finishers: number): number {
  return TEAM_COUNT_RULE.find((r) => finishers >= r.from)?.teams ?? 2;
}

/** Anything but an explicit "auto" keeps the saved number, so a row from before this setting doesn't change. */
export function parseTeamCountMode(value: unknown): TeamCountMode {
  return value === "auto" ? "auto" : "manual";
}

export function resolveTeamCount(
  settings: { team_count_mode?: unknown; division_count: number },
  finishers: number,
): number {
  if (parseTeamCountMode(settings.team_count_mode) === "auto") return teamsForFinishers(finishers);
  return Math.min(5, Math.max(1, Math.floor(settings.division_count)));
}
