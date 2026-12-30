import Link from "next/link";
import type { ReactNode } from "react";

import { DivisionBadge } from "@/components/results/DivisionBadge";
import { FieldDots } from "@/components/results/story/FieldDots";
import { ShareCardStudio } from "@/components/share/ShareCardStudio";
import { formatFinishTime } from "@/lib/result-format";
import { formatGap } from "@/lib/result-story/build";
import { teamTheme } from "@/lib/result-story/theme";
import { hasReveal, type ResultStory } from "@/lib/result-story/types";
import { ordinal } from "@/lib/ordinal";
import { DEFAULT_PUBLIC_ROUTE } from "@/lib/routes";

/** A runner's own result: team place first, then the field, the battle around them, and the champions. */
export function ResultPage({ story: s }: { story: ResultStory }) {
  const theme = teamTheme(s.team);
  const wonSomething = s.totalWonText != null || s.prizes.length > 0;
  const stats = [
    { value: s.timeText, label: "Time" },
    s.paceText ? { value: s.paceText, label: "Per mile" } : null,
    s.teamPlace && s.teamSize > 0
      ? { value: `${s.teamPlace} of ${s.teamSize}`, label: "On your team" }
      : null,
    !s.paceText && s.overallPlaceText ? { value: s.overallPlaceText, label: "Overall" } : null,
  ].filter((x) => x != null);

  return (
    <>
      <section className="overflow-hidden rounded-2xl shadow-sm">
        <div className="p-6 text-white sm:p-10" style={{ backgroundColor: theme.backdrop }}>
          <p className="text-sm" style={{ color: theme.soft }}>
            {s.raceTitle}, {s.distanceLabel}
            {s.dateAndPlace ? <span className="block">{s.dateAndPlace}</span> : null}
          </p>
          <div className="mt-4 flex items-center justify-between gap-4">
            <h1 className="font-display min-w-0">
              {s.teamPlaceText && s.team ? (
                <>
                  <span className="block text-7xl font-bold leading-none sm:text-8xl">{s.teamPlaceText}</span>
                  <span className="mt-2 block text-3xl font-semibold leading-tight">on Team {s.team}</span>
                </>
              ) : (
                <span className="block text-4xl font-semibold leading-tight">You ran your race.</span>
              )}
            </h1>
            {s.team ? (
              <span className="w-36 shrink-0 sm:w-52">
                <DivisionBadge division={s.team} size={208} fluid />
              </span>
            ) : null}
          </div>
          <dl className="mt-7 flex flex-wrap justify-between gap-x-6 gap-y-3">
            {stats.map((x) => (
              <div key={x.label} className="flex flex-col-reverse">
                <dt className="text-sm" style={{ color: theme.soft }}>
                  {x.label}
                </dt>
                <dd className="font-display text-2xl font-semibold tabular-nums">{x.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {wonSomething ? (
          <div className="bg-[#E87722] px-6 py-4 text-[#14202E] sm:px-10">
            <p className="text-sm">You won</p>
            <ul className="font-display text-2xl font-semibold leading-tight">
              {s.totalWonText ? <li className="tabular-nums">{s.totalWonText}</li> : null}
              {s.prizes.map((p) => (
                <li key={p.id} className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 break-words">{p.item}</span>
                  <span className="shrink-0 text-lg tabular-nums">{p.valueText} value</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {hasReveal(s) ? (
        <Link
          href={s.links.reveal}
          className="mt-4 flex min-h-12 items-center justify-center rounded-lg border-2 border-[#1E3A5F]/20 px-5 text-sm font-semibold text-[#1E3A5F] transition-colors hover:border-[#E87722] hover:text-[#B4530F]"
        >
          Play your team reveal
        </Link>
      ) : null}

      {s.finishers > 1 && s.chart.columns.length > 0 ? (
        <Section title="Where you landed">
          <FieldDots chart={s.chart} team={s.team} />
          <p className="mt-3 text-sm text-[#1E3A5F]/75">
            {s.finishers} finishers, fastest on the left.
            {s.overallPlaceText ? ` You were ${s.overallPlaceText} overall.` : ""}
          </p>
        </Section>
      ) : null}

      {s.rivals.length > 0 ? (
        <Section title="Your battle">
          <ol className="-mx-3">
            {s.rivals.map((r) => (
              <li
                key={r.id}
                className="flex min-h-14 items-center gap-3 rounded-lg px-3 text-[#1E3A5F]"
                style={r.isYou ? { backgroundColor: theme.soft, fontWeight: 700 } : undefined}
              >
                <span className="font-display w-12 shrink-0 text-xl font-semibold">{ordinal(r.place)}</span>
                <span className="min-w-0 flex-1 break-words">
                  {r.isYou ? "You" : r.name}
                  {r.isYou ? null : (
                    <span className="block text-sm text-[#1E3A5F]/75">{formatGap(r.gapMs)}</span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums">{formatFinishTime(r.finishTimeMs)}</span>
              </li>
            ))}
          </ol>
          <Link
            href={s.links.fullResults}
            className="mt-3 flex min-h-12 items-center justify-center rounded-lg border-2 border-[#1E3A5F] px-5 text-sm font-semibold text-[#1E3A5F] transition-colors hover:border-[#E87722] hover:text-[#B4530F]"
          >
            See full race results
          </Link>
        </Section>
      ) : null}

      {s.moneyLines.length > 0 ? (
        <Section title="Payout breakdown">
          <dl className="space-y-2 text-sm">
            {s.moneyLines.map((m) => (
              <div key={m.label} className="flex items-center justify-between gap-4">
                <dt className="text-[#1E3A5F]/75">{m.label}</dt>
                <dd className="font-semibold tabular-nums">{m.amountText}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 border-t border-[#1E3A5F]/10 pt-2">
              <dt className="font-semibold">Total</dt>
              <dd className="font-display text-lg font-bold tabular-nums">{s.totalWonText}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-[#1E3A5F]/75">Winnings are credited to your Peer Racing wallet.</p>
        </Section>
      ) : null}

      {s.finishClip ? (
        <Section title="Your finish">
          <p className="text-sm text-[#1E3A5F]/75">
            Caught by the finish camera. Download it and post it with your result card.
          </p>
          <video
            src={`${s.finishClip.url}#t=${s.finishClip.startSeconds.toFixed(1)}`}
            controls
            playsInline
            preload="metadata"
            className="mt-3 w-full rounded-lg bg-black"
          />
          <a
            href={s.finishClip.url}
            download
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-md bg-[#1E3A5F] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A5F]/90"
          >
            Download clip
          </a>
        </Section>
      ) : null}

      {/* Fields under five finishers are a single team, so there is no set of champions to show. */}
      {s.champions.length > 1 ? (
        <Section title={`${countWord(s.champions.length)} teams, ${countWord(s.champions.length).toLowerCase()} champions`}>
          <ul className="space-y-4">
            {s.champions.map((c) => (
              <li key={c.team} className="flex items-center gap-4">
                <DivisionBadge division={c.team} size={64} />
                <span className="min-w-0 flex-1">
                  <span className="font-display block break-words text-lg font-semibold leading-tight">{c.name}</span>
                  <span className="text-sm text-[#1E3A5F]/75">Team {c.team} champion</span>
                </span>
                <span className="shrink-0 tabular-nums">{formatFinishTime(c.finishTimeMs)}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <section id="share" className="mt-6 scroll-mt-24">
        <ShareCardStudio data={s.share} fileBase={s.shareFileBase} />
      </section>

      <section className="mt-6 rounded-2xl bg-[#12263F] p-6 text-white sm:p-10">
        <h2 className="font-display text-2xl font-semibold">Run the next one</h2>
        <p className="mt-2 text-sm text-[#D5E1EE]">Your race, your pace. See what&apos;s open to enter.</p>
        <Link
          href={DEFAULT_PUBLIC_ROUTE}
          className="mt-5 flex min-h-14 items-center justify-center rounded-lg bg-[#E87722] px-5 text-lg font-bold text-[#14202E] transition-colors hover:bg-[#F08A3C]"
        >
          Find a race
        </Link>
      </section>
    </>
  );
}

function countWord(n: number): string {
  return ["Zero", "One", "Two", "Three", "Four", "Five"][n] ?? String(n);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 rounded-2xl border border-[#1E3A5F]/10 bg-white p-6 shadow-sm">
      <h2 className="font-display mb-4 text-2xl font-semibold text-[#1E3A5F]">{title}</h2>
      {children}
    </section>
  );
}
