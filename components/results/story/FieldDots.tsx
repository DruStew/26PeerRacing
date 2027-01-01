import type { FieldChart } from "@/lib/result-story/build";
import { teamTheme } from "@/lib/result-story/theme";

const PITCH = 18;
const RADIUS = 7;
const YOU_LABEL_HEIGHT = 44;

/** The whole field, one dot per runner, fastest on the left, colored by team. Columns fill
 * from the bottom in finish order, so your dot sits in your real place. */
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
  const dotX = (column: number) => left + column * PITCH + PITCH / 2;
  const dotY = (dot: number) => height - PITCH / 2 - dot * PITCH;
  const you = chart.you;
  // The line down to you runs beside your column, so it never crosses the runners stacked above you.
  const lineX = you ? dotX(you.column) + (you.column === 0 ? PITCH / 2 : -PITCH / 2) : 0;
  const markerScale = Math.max(1, scale);
  const podium = chart.runnersPerDot === 1 && scale <= 1.2 ? podiumDots(chart, team) : [];
  const total = chart.teams.reduce((s, t) => s + t.runners, 0);

  return (
    <div className="mx-auto max-w-md">
      <svg
        viewBox={`0 ${-24 * scale} ${width} ${height + 24 * scale}`}
        role="img"
        aria-label={`${total} finishers, fastest on the left, grouped by team.${
          you && team ? ` You are marked${you.place ? `, number ${you.place}` : ""} on Team ${team}.` : ""
        }`}
        className="block w-full"
      >
        {chart.columns.map((c, i) =>
          Array.from({ length: c.dots }, (_, k) =>
            i === you?.column && k === you.dot ? null : (
              <circle
                key={`${i}-${k}`}
                cx={dotX(i)}
                cy={dotY(k)}
                r={RADIUS}
                fill={teamTheme(c.team).dot}
                fillOpacity={dark && c.team !== team ? 0.5 : 1}
              />
            ),
          ),
        )}
        {podium.map((d) =>
          d.column === you?.column && d.dot === you.dot ? null : (
            <text
              key={d.place}
              x={dotX(d.column)}
              y={dotY(d.dot)}
              dy="0.36em"
              textAnchor="middle"
              fontSize={11}
              fontWeight={700}
              fill="#14202E"
            >
              {d.place}
            </text>
          ),
        )}
        {you ? (
          <g>
            <path
              d={`M${lineX} 4V${dotY(you.dot)}H${dotX(you.column)}`}
              fill="none"
              stroke={ink}
              strokeWidth={2 * scale}
            />
            <circle cx={dotX(you.column)} cy={dotY(you.dot)} r={10 * markerScale} fill={ink} />
            {you.place ? (
              <text
                x={dotX(you.column)}
                y={dotY(you.dot)}
                dy="0.36em"
                textAnchor="middle"
                fontSize={(you.place > 99 ? 9 : 13) * markerScale}
                fontWeight={700}
                fill={dark ? "#14202E" : "#FFFFFF"}
              >
                {you.place}
              </text>
            ) : null}
            <text
              x={Math.min(width - 18 * scale, Math.max(18 * scale, lineX))}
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

/** Where your team's first three finishers sit, counting up each column and then across. */
function podiumDots(chart: FieldChart, team: string | null) {
  return chart.columns
    .flatMap((c, column) => (c.team === team ? Array.from({ length: c.dots }, (_, dot) => ({ column, dot })) : []))
    .slice(0, 3)
    .map((d, i) => ({ ...d, place: i + 1 }));
}
