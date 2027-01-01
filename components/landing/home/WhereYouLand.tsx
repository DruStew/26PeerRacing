"use client";

import Image from "next/image";
import { useState } from "react";

import { FIELD, PODIUM, TEAMS } from "./explainer";
import css from "./home.module.css";

const COL_START: Record<number, number> = {};
for (const f of FIELD) COL_START[f.col] ??= f.i;

type Runner = (typeof FIELD)[number];

export function ordinal(n: number) {
  const teen = n % 100 > 10 && n % 100 < 14;
  return `${n}${teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}

/** Example 10 mile times: each column is five minutes wide. */
function finishTime(f: Runner) {
  const s = Math.round((61.05 + f.col * 5 + ((f.i - COL_START[f.col]) / f.n) * 5) * 60);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

const x = (f: Runner) => Math.round((30 + f.col * 26.4 + f.team * 13) * 10) / 10;
const y = (row: number) => 284 - row * 24;

export function WhereYouLand() {
  const [finish, setFinish] = useState(88);
  const you = FIELD[finish - 1];
  const team = TEAMS[you.team];
  const time = finishTime(you);
  const top = y(you.n - 1) - 16;
  const label = { textAnchor: "middle" as const, fontFamily: "var(--head)", fontWeight: 700 };

  return (
    <section id="land" className={css.land} style={{ background: team.bg }}>
      <div className={css.in}>
        <h2>Where would you land?</h2>
        <div className={css.g}>
          <div>
            <svg
              className={css.curve}
              viewBox="0 -14 640 314"
              role="img"
              aria-label="100 finishers stacked by finish time, fastest on the left, colored by team"
            >
              {FIELD.map((f) => (
                <circle
                  key={f.i}
                  cx={x(f)}
                  cy={y(f.row)}
                  r={9.6}
                  fill={TEAMS[f.team].c}
                  opacity={f.team === you.team ? 1 : 0.42}
                />
              ))}
              <circle cx={x(you)} cy={y(you.row)} r={11.5} fill={team.c} stroke="#fff" strokeWidth={4} />
              {FIELD.filter((f) => f.team === you.team && f.place <= PODIUM).map((f) => (
                <text key={f.i} x={x(f)} y={y(f.row) + 5} fontSize={14} fill="#0b1a2c" {...label}>
                  {f.place}
                </text>
              ))}
              <path d={`M${x(you) - 13} ${y(you.row)}V${top + 4}`} stroke="#fff" strokeWidth={2} />
              <text x={x(you) - 11} y={top - 2} fontSize={21} fill="#fff" {...label}>
                You
              </text>
            </svg>
            <label htmlFor="pace">
              Drag to your 10 mile time <output htmlFor="pace">{time}</output>
            </label>
            <input
              id="pace"
              type="range"
              min={1}
              max={FIELD.length}
              value={finish}
              aria-valuetext={time}
              onChange={(e) => setFinish(Number(e.target.value))}
            />
            <div className={css.ends}>
              <span>Faster</span>
              <span>Slower</span>
            </div>
          </div>
          <div className={css.res} aria-live="polite">
            <Image
              src={`/home/${team.name.toLowerCase()}.webp`}
              alt={`Team ${team.name} badge`}
              width={640}
              height={545}
              unoptimized
            />
            <div className={css.place}>{ordinal(you.place)}</div>
            <div className={css.team}>on Team {team.name}</div>
            <p>
              {you.i === 0
                ? "First across the line, and top of the Alpha podium."
                : `Most races would call that ${ordinal(finish)} out of 100.${you.place <= PODIUM ? " Here, it’s a podium." : ""}`}
            </p>
          </div>
        </div>
        <p className={css.note}>
          Example race with 100 runners. On race day the teams come from that day&apos;s finish times, so the cut lines
          move with every field.
        </p>
      </div>
    </section>
  );
}
