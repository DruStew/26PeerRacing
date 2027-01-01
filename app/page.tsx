import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { HomeTop } from "@/components/landing/home/HomeTop";
import { RaceNewsForm } from "@/components/landing/home/RaceNewsForm";
import { Sandbagging } from "@/components/landing/home/Sandbagging";
import { WhereYouLand } from "@/components/landing/home/WhereYouLand";
import { TEAMS } from "@/components/landing/home/explainer";
import { FOUNDER_LETTER } from "@/components/landing/home/founder-letter";
import css from "@/components/landing/home/home.module.css";
import { DEFAULT_PUBLIC_ROUTE, MEMBERSHIP_ROUTE, RACE_RESULTS_ROUTE } from "@/lib/routes";

const TITLE = "Peer Racing | Run your race. Your race, your pace.";
const DESCRIPTION =
  "Everyone runs together. Then your finish time puts you on one of five teams, and every team has its own podium.";

export const metadata: Metadata = {
  metadataBase: new URL("https://peerracing.com"),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    siteName: "Peer Racing",
    type: "website",
    images: [{ url: "/home/share.jpg", width: 1200, height: 630, alt: "Run your race. Your race, your pace." }],
  },
  twitter: { card: "summary_large_image", images: ["/home/share.jpg"] },
};

const TEAM_LINES = [
  "Sharp as a summit. First to the line.",
  "Lightning fast and always after the next PR.",
  "Rung by rung, climbing higher every race.",
  "Steady, stubborn miles. Always ascending.",
  "Every journey starts somewhere. This one has a podium.",
];

const QUESTIONS = [
  {
    q: "Do I have to be fast?",
    a: "No. You're up against the runners who finished near you, not the whole field. There's a winner on Echo just like there's a winner on Alpha.",
  },
  {
    q: "Can I just take it easy?",
    a: "Yes. Training run, all-out effort or the struggle bus, it all counts. Settle in and you can still end up on a podium.",
  },
  {
    q: "When do I find out my team?",
    a: "The first runners across the line fill the Alpha podium. Bravo through Echo are set when the last runner finishes, because it takes the whole field's times to make them.",
  },
  {
    q: "What do winners get?",
    a: "Cash, prizes or both, depending on the race. Every team has its own winners.",
  },
  {
    q: "Are there always five teams?",
    a: "In a full field, yes. A small race can have fewer, so there's still real company on each team.",
  },
  {
    q: "Do I need to be a member?",
    a: "Every racer is a Peer Racing member. If you aren't one yet, you'll be walked through it when you enter.",
  },
];

export default function Home() {
  return (
    <>
      <LandingNavbar />
      <main className={css.home}>
        <HomeTop />
        <WhereYouLand />
        <Sandbagging />

        <section id="teams" className={css.teams}>
          <div className={css.in}>
            <h2>Enter as a runner. Leave on a team.</h2>
            <p>
              You don&apos;t pick your team and nobody picks it for you. Your finish time does. The first runners in
              fill the Alpha podium, and every other team is set when the last runner finishes.
            </p>
          </div>
          <div className={css.five}>
            {TEAMS.map((team, i) => (
              <article key={team.name} style={{ background: team.bg }}>
                <Image src={`/home/${team.name.toLowerCase()}.webp`} alt="" width={640} height={545} unoptimized />
                <h3>Team {team.name}</h3>
                <p>{TEAM_LINES[i]}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="from-founder" className={css.dru}>
          <div className={css.in}>
            <blockquote>
              “How about earning a spot on a team and actually having a shot at cash and prizes — whether you split the
              gates and ran a 5-minute mile or gutted out a rough 14-minute mile.”
            </blockquote>
            <p>Dru Stewart, founder</p>
            <details className={css.letter}>
              <summary>Read the full letter</summary>
              <div>
                {FOUNDER_LETTER.map((text) => (
                  <p key={text}>{text}</p>
                ))}
              </div>
            </details>
          </div>
        </section>

        <section id="questions" className={css.ask}>
          <div className={css.in}>
            <h2>Good questions</h2>
            <div className={css.qa}>
              {QUESTIONS.map(({ q, a }) => (
                <div key={q}>
                  <h3>{q}</h3>
                  <p>{a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="first" className={css.first}>
          <div className={`${css.in} ${css.g}`}>
            <div>
              <h2>Be there for the first one</h2>
              <p>
                We&apos;re lining up our first race weekend now. Leave your email and you&apos;ll get the date and place
                as soon as they&apos;re set.
              </p>
            </div>
            <RaceNewsForm />
          </div>
        </section>

        <footer>
          <div className={css.in}>
            <Image src="/home/logo-light.svg" alt="Peer Racing" width={960} height={493} unoptimized />
            <Link href={DEFAULT_PUBLIC_ROUTE}>Races</Link>
            <Link href={RACE_RESULTS_ROUTE}>Results</Link>
            <Link href={MEMBERSHIP_ROUTE}>Membership</Link>
            <Link href="/promoter">Put on a race</Link>
          </div>
        </footer>
      </main>
    </>
  );
}
