import { DIVISION_COLORS } from "@/components/results/DivisionBadge";

/** Dark backdrop per team, deep enough for white text and the team badge. */
const TEAM_BACKDROP: Record<string, string> = {
  Alpha: "#4A0B0E",
  Bravo: "#0D2F4A",
  Charlie: "#0C3A14",
  Delta: "#4A2608",
  Echo: "#2F0D47",
};

export const NAVY_BACKDROP = "#12263F";

export function teamTheme(team: string | null) {
  const colors = (team && DIVISION_COLORS[team]) || null;
  return {
    backdrop: (team && TEAM_BACKDROP[team]) || NAVY_BACKDROP,
    /** Secondary text on the backdrop. */
    soft: colors?.light ?? "#D5E1EE",
    dot: colors?.base ?? "#1E3A5F",
  };
}
