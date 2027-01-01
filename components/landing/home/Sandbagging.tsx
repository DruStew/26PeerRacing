import Image from "next/image";

import { EXAMPLE_FIELDS } from "./example-fields";
import { TEAMS } from "./explainer";
import css from "./home.module.css";

const STEP = 13;
const timeToX = (seconds: number) => Math.round((12 + ((seconds / 60 - 50) / 135) * 576) * 10) / 10;

function FieldRow({ field }: { field: (typeof EXAMPLE_FIELDS)[number] }) {
  const ends = field.sizes.map((_, i) => field.sizes.slice(0, i + 1).reduce((a, b) => a + b, 0));
  const teamOf = (i: number) => TEAMS[ends.findIndex((end) => i < end)];
  const team = teamOf(field.you);
  const youX = timeToX(field.times[field.you]);
  const columns = field.times.map((s) => Math.round(timeToX(s) / STEP));

  return (
    <div className={css.day}>
      <b>{field.name}</b>
      <svg viewBox="0 0 600 124" role="img" aria-label={`${field.name}: 1:42:18 lands on Team ${team.name}`}>
        {columns.map((col, i) =>
          i === field.you ? null : (
            <circle
              key={i}
              cx={col * STEP}
              cy={104 - columns.slice(0, i).filter((c) => c === col).length * STEP}
              r={5.4}
              fill={teamOf(i).c}
            />
          ),
        )}
        <path d={`M${youX} 0V124`} stroke="#fff" strokeWidth={2.5} />
        <circle cx={youX} cy={114} r={8} fill={team.c} stroke="#fff" strokeWidth={3} />
      </svg>
      <div>
        <Image src={`/home/${team.name.toLowerCase()}.webp`} alt="" width={640} height={545} unoptimized />
        Team {team.name}
      </div>
    </div>
  );
}

export function Sandbagging() {
  return (
    <section id="sandbagging" className={css.bag}>
      <div className={css.in}>
        <div className={css.g}>
          <h2>What about sandbagging?</h2>
          <div>
            <p>
              To sandbag, you have to know where the line is. The Alpha podium fills as the first runners come in. Bravo
              through Echo aren&apos;t set until the last runner finishes, because those teams come from the whole
              field&apos;s times.
            </p>
            <p>
              So easing up to drop down a team is a blind guess, and it could cost you the podium you were about to
              earn.
            </p>
          </div>
        </div>
        <h3>Same runner, same 1:42:18, three different races</h3>
        <div>
          {EXAMPLE_FIELDS.map((f) => (
            <FieldRow key={f.name} field={f} />
          ))}
        </div>
        <p className={css.note}>Three made-up fields of 60 runners, split with the same math we use on race day.</p>
        <p className={css.say}>
          Go on a training run. Give it your all. Have a great race, or ride the struggle bus mile after mile. It
          doesn&apos;t matter. Run your race.
        </p>
      </div>
    </section>
  );
}
