import type { FieldChart } from "@/lib/result-story/build";
import { teamTheme } from "@/lib/result-story/theme";

const PITCH = 18;
const RADIUS = 7;
const YOU_LABEL_HEIGHT = 44;

/** The whole field, one dot per runner, fastest on the left, colored by team, with you marked. */
export function FieldDots({
  chart,
  team,
  dark = false,
}: {
  chart: FieldChart;
  team: string | null;
  /** On the dark reveal cards the other teams fade back. */
  dark?: boolean;
}) {
  if (chart.columns.length === 0) return null;
  const ink = dark ? "#FFFFFF" : "#1E3A5F";
  const tallest = Math.max(...chart.columns.map((c) => c.dots));
  // Small fields keep their dots a sensible size instead of stretching to fill the width.
  const width = Math.max(chart.columns.length, 14) * PITCH;
  const left = (width - chart.columns.length * PITCH) / 2;
  const height = YOU_LABEL_HEIGHT + tallest * PITCH;
  const scale = width / 342;
  const youAt = chart.columns.findIndex((c) => c.hasYou);
  const youX = left + youAt * PITCH + PITCH / 2;
  const youY = youAt < 0 ? 0 : height - PITCH / 2 - (chart.columns[youAt].dots - 1) * PITCH;
  const total = chart.teams.reduce((s, t) => s + t.runners, 0);

  return (
    <div className="mx-auto max-w-md">
      <svg
        viewBox={`0 ${-24 * scale} ${width} ${height + 24 * scale}`}
        role="img"
        aria-label={`${total} finishers, fastest on the left, grouped by team.${
          youAt >= 0 && team ? ` You are marked on Team ${team}.` : ""
        }`}
        className="block w-full"
      >
        {chart.columns.map((c, i) =>
          Array.from({ length: c.dots }, (_, k) =>
            i === youAt && k === c.dots - 1 ? null : (
              <circle
                key={`${i}-${k}`}
                cx={left + i * PITCH + PITCH / 2}
                cy={height - PITCH / 2 - k * PITCH}
                r={RADIUS}
                fill={teamTheme(c.team).dot}
                fillOpacity={dark && c.team !== team ? 0.5 : 1}
              />
            ),
          ),
        )}
        {youAt >= 0 ? (
          <g>
            <line x1={youX} x2={youX} y1={4} y2={youY - 11} stroke={ink} strokeWidth={2 * scale} />
            <circle cx={youX} cy={youY} r={10 * Math.max(1, scale)} fill={ink} />
            <circle cx={youX} cy={youY} r={5 * Math.max(1, scale)} fill={teamTheme(team).dot} />
            <text
              x={Math.min(width - 18 * scale, Math.max(18 * scale, youX))}
              y={-4 * scale}
              textAnchor="middle"
              fontSize={18 * scale}
              fontWeight={700}
              fill={ink}
            >
              You
            </text>
          </g>
        ) : null}
      </svg>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm" style={{ color: ink }}>
        {chart.teams.map((t) => (
          <li key={t.team} className={`flex items-center gap-1.5 ${t.team === team ? "font-bold" : ""}`}>
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: teamTheme(t.team).dot }}
              aria-hidden
            />
            {t.team} <span className="tabular-nums">{t.runners}</span>
          </li>
        ))}
      </ul>
      {chart.runnersPerDot > 1 ? (
        <p className="mt-2 text-center text-sm" style={{ color: ink }}>
          Each dot is up to {chart.runnersPerDot} runners.
        </p>
      ) : null}
    </div>
  );
}
