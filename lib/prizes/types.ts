/** The prize list a producer enters for one distance: one row per prize handed out. */

export const PRIZE_TEAMS = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"] as const;
export type PrizeTeam = (typeof PRIZE_TEAMS)[number];

export const MAX_PRIZE_PLACE = 50;
export const MAX_PRIZES = 250;
const MAX_ITEM_LENGTH = 120;
/** $100,000 per prize: catches typos long before the integer column overflows. */
const MAX_VALUE_CENTS = 10_000_000;

export type PrizeListItem = {
  id: string;
  /** What the runner takes home, e.g. "Garmin Forerunner 265". */
  item: string;
  /** Retail value: the public number, used for every "given back to runners" total. */
  value_cents: number;
  /** What we or the producer actually paid, used for the budget. 0 = donated. Never shown to runners. */
  cost_cents: number;
  team: PrizeTeam;
  /** 1-based finishing place within the team. */
  place: number;
};

export function isPrizeTeam(value: unknown): value is PrizeTeam {
  return PRIZE_TEAMS.includes(value as PrizeTeam);
}

/** Validate a prize list from the browser. Every prize needs a name, a value, a team, and a place. */
export function validatePrizeList(
  raw: unknown,
  teamCount: number,
): { ok: true; prizes: PrizeListItem[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) return { ok: false, error: "The prize list is not valid." };
  if (raw.length > MAX_PRIZES) return { ok: false, error: `A race can have at most ${MAX_PRIZES} prizes.` };

  const prizes: PrizeListItem[] = [];
  const ids = new Set<string>();
  for (const [i, value] of raw.entries()) {
    const row = (value ?? {}) as Record<string, unknown>;
    const item = typeof row.item === "string" ? row.item.trim() : "";
    const name = item || `Prize ${i + 1}`;
    if (!item) return { ok: false, error: `Prize ${i + 1} needs a name.` };
    if (item.length > MAX_ITEM_LENGTH) {
      return { ok: false, error: `Prize names can be at most ${MAX_ITEM_LENGTH} characters.` };
    }
    const valueCents = Math.round(Number(row.value_cents));
    if (!Number.isFinite(valueCents) || valueCents <= 0) {
      return { ok: false, error: `${name} needs a retail value so it counts toward what was given back.` };
    }
    if (valueCents > MAX_VALUE_CENTS) return { ok: false, error: `${name} has a value over $100,000.` };
    const costCents = typeof row.cost_cents === "number" ? Math.round(row.cost_cents) : NaN;
    if (!Number.isFinite(costCents) || costCents < 0) {
      return { ok: false, error: `${name} needs its actual cost. Enter 0 if it was donated.` };
    }
    if (costCents > MAX_VALUE_CENTS) return { ok: false, error: `${name} has a cost over $100,000.` };
    if (!isPrizeTeam(row.team)) return { ok: false, error: `${name} needs a team.` };
    if (PRIZE_TEAMS.indexOf(row.team) >= teamCount) {
      return {
        ok: false,
        error: `${name} is set for the ${row.team} team, but this race only has ${teamCount} ${
          teamCount === 1 ? "team" : "teams"
        }.`,
      };
    }
    const place = Number(row.place);
    if (!Number.isInteger(place) || place < 1 || place > MAX_PRIZE_PLACE) {
      return { ok: false, error: `${name} needs a place from 1 to ${MAX_PRIZE_PLACE}.` };
    }
    const givenId = typeof row.id === "string" ? row.id.slice(0, 64) : "";
    const id = givenId && !ids.has(givenId) ? givenId : `prize-${i + 1}-${ids.size}`;
    ids.add(id);
    prizes.push({ id, item, value_cents: valueCents, cost_cents: costCents, team: row.team, place });
  }
  return { ok: true, prizes: sortPrizes(prizes) };
}

/** Team order, then place, then most valuable first. */
export function sortPrizes<T extends { team: PrizeTeam; place: number; value_cents: number }>(prizes: T[]): T[] {
  return [...prizes].sort(
    (a, b) =>
      PRIZE_TEAMS.indexOf(a.team) - PRIZE_TEAMS.indexOf(b.team) ||
      a.place - b.place ||
      b.value_cents - a.value_cents,
  );
}

export function totalPrizeCostCents(prizes: { cost_cents: number }[]): number {
  return prizes.reduce((sum, p) => sum + p.cost_cents, 0);
}

export function totalPrizeValueCents(prizes: { value_cents: number }[]): number {
  return prizes.reduce((sum, p) => sum + p.value_cents, 0);
}
