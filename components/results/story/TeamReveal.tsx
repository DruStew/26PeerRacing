"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { DivisionBadge } from "@/components/results/DivisionBadge";
import { FieldDots } from "@/components/results/story/FieldDots";
import { NAVY_BACKDROP, teamTheme } from "@/lib/result-story/theme";
import type { ResultStory } from "@/lib/result-story/types";
import { buildCaption, renderShareCard } from "@/lib/share/share-card";

type Card = { key: string; onTeam: boolean; next: string | null; body: ReactNode };

/** Tap-through reveal: your time, your team, your place, what you won, then a card to share. */
export function TeamReveal({ story: s }: { story: ResultStory }) {
  const [step, setStep] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const theme = teamTheme(s.team);
  const teamCount = s.chart.teams.length;
  const others = s.teamSize - 1;
  const won = s.totalWonText != null || s.prizes.length > 0;

  // Move screen readers and keyboards along with the card, but leave the first load alone.
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [step]);
  const go = (to: number) => {
    moved.current = true;
    setStep(to);
  };

  const heading = "font-display font-semibold leading-tight outline-none";
  const cards: Card[] = [
    {
      key: "time",
      onTeam: false,
      next: "See your team",
      body: (
        <>
          <h1 ref={headingRef} tabIndex={-1} className={`${heading} text-3xl`}>
            You ran your race.
          </h1>
          <p className="font-display mt-6 whitespace-nowrap text-[clamp(3.5rem,24vw,7rem)] font-bold leading-none tracking-tight tabular-nums motion-safe:animate-reveal-up">
            {s.timeText}
          </p>
          <p className="mt-4 text-xl text-[#D5E1EE]">
            {s.distanceLabel}
            {s.paceText ? ` at ${s.paceText} a mile` : ""}
          </p>
          <p className="mt-10 text-lg">
            {s.finishers} {s.finishers === 1 ? "runner" : "runners"} finished.
            {teamCount > 1 ? ` Now they split into ${teamCount} teams.` : ""}
          </p>
        </>
      ),
    },
    {
      key: "team",
      onTeam: true,
      next: "See where you placed",
      body: (
        <div className="text-center">
          <p className="text-xl" style={{ color: theme.soft }}>
            You landed on
          </p>
          <div className="mx-auto my-6 w-[min(20rem,42dvh)] motion-safe:animate-reveal-pop">
            <DivisionBadge division={s.team ?? ""} size={320} fluid />
          </div>
          <h1 ref={headingRef} tabIndex={-1} className={`${heading} text-5xl`}>
            Team {s.team}
          </h1>
          {others > 0 ? (
            <p className="mt-3 text-lg">
              With {others} {others === 1 ? "other" : "others"} who ran like you.
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "place",
      onTeam: true,
      next: won ? "See what you won" : "Make your share card",
      body: (
        <>
          <h1 ref={headingRef} tabIndex={-1} className={`${heading} motion-safe:animate-reveal-up`}>
            <span className="block text-8xl font-bold leading-none">{s.teamPlaceText}</span>
            <span className="mt-3 block text-3xl">
              on Team {s.team}.{(s.teamPlace ?? 99) <= 3 ? " Podium!" : ""}
            </span>
          </h1>
          {s.finishers > 1 ? (
            <>
              <div className="mt-6">
                <FieldDots chart={s.chart} team={s.team} dark />
              </div>
              <p className="mt-4" style={{ color: theme.soft }}>
                The whole field, fastest on the left.
              </p>
            </>
          ) : null}
        </>
      ),
    },
    ...(won
      ? [
          {
            key: "won",
            onTeam: true,
            next: "Make your share card",
            body: (
              <>
                <h1 ref={headingRef} tabIndex={-1} className={`${heading} text-4xl`}>
                  You won
                </h1>
                {s.totalWonText ? (
                  <div className="motion-safe:animate-reveal-up">
                    <p className="font-display mt-6 whitespace-nowrap text-[clamp(3rem,18vw,5.5rem)] font-bold leading-none tabular-nums">
                      {s.totalWonText}
                    </p>
                    <p className="mt-3 text-lg" style={{ color: theme.soft }}>
                      It&apos;s in your Peer Racing wallet.
                    </p>
                  </div>
                ) : null}
                {s.prizes.length > 0 ? (
                  <ul className="mt-8 space-y-5 motion-safe:animate-reveal-up">
                    {s.prizes.map((p) => (
                      <li key={p.id}>
                        <span className="font-display block break-words text-3xl font-semibold leading-tight">
                          {p.item}
                        </span>
                        {p.valueText ? (
                          <span className="text-lg" style={{ color: theme.soft }}>
                            {p.valueText}
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ),
          },
        ]
      : []),
    {
      key: "share",
      onTeam: false,
      next: null,
      body: <ShareStep story={s} headingRef={headingRef} headingClass={heading} />,
    },
  ];
  const card = cards[step];

  return (
    <main
      className="flex min-h-dvh flex-col text-white transition-colors duration-500"
      style={{ backgroundColor: card.onTeam ? theme.backdrop : NAVY_BACKDROP }}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-8 pt-5">
        <div className="flex gap-1.5" role="img" aria-label={`Step ${step + 1} of ${cards.length}`}>
          {cards.map((c, i) => (
            <span key={c.key} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-white" : "bg-white/30"}`} />
          ))}
        </div>
        <div className="mt-1 flex items-center justify-between gap-4 text-sm">
          {step > 0 ? (
            <button type="button" onClick={() => go(step - 1)} className="min-h-11 shrink-0 underline underline-offset-4">
              Back
            </button>
          ) : null}
          <span className="min-w-0 flex-1 truncate">
            {s.raceTitle}, {s.distanceLabel}
          </span>
          <Link href={s.links.result} className="flex min-h-11 shrink-0 items-center underline underline-offset-4">
            Skip
          </Link>
        </div>

        <div key={card.key} className="flex flex-1 flex-col justify-center py-6">
          {card.body}
        </div>

        {card.next ? (
          <button
            type="button"
            onClick={() => go(step + 1)}
            className="min-h-14 rounded-xl bg-[#E87722] px-5 text-lg font-bold text-[#14202E] transition-colors hover:bg-[#F08A3C]"
          >
            {card.next}
          </button>
        ) : null}
      </div>
    </main>
  );
}

function ShareStep({
  story: s,
  headingRef,
  headingClass,
}: {
  story: ResultStory;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  headingClass: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function draw() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        await renderShareCard(canvas, s.share, null, "9:16");
        // Made ahead of time: phones only open the share sheet straight from the tap.
        canvas.toBlob(
          (blob) => {
            if (blob && !cancelled) {
              setFile(new File([blob], `${s.shareFileBase}-story.jpg`, { type: "image/jpeg" }));
            }
          },
          "image/jpeg",
          0.92,
        );
      } catch {
        if (!cancelled) setProblem("We couldn't make your card. Your full result has another way to make one.");
      }
    }
    void draw();
    return () => {
      cancelled = true;
    };
  }, [s]);

  const share = async () => {
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: buildCaption(s.share) });
      } catch (e) {
        // Closing the share sheet isn't a failure.
        if (!(e instanceof DOMException && e.name === "AbortError")) {
          setProblem("Sharing didn't open. You can download the card from your full result.");
        }
      }
      return;
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex flex-1 flex-col">
      <h1 ref={headingRef} tabIndex={-1} className={`${headingClass} text-3xl`}>
        Show it off
      </h1>
      <div className="flex flex-1 items-center justify-center py-5">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Your result card"
          className="aspect-9/16 h-[min(30rem,50dvh)] rounded-xl bg-black/20"
        />
      </div>
      {problem ? (
        <p role="alert" className="mb-3">
          {problem}
        </p>
      ) : null}
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => void share()}
          disabled={!file}
          className="min-h-14 rounded-xl bg-[#E87722] px-5 text-lg font-bold text-[#14202E] transition-colors hover:bg-[#F08A3C] disabled:opacity-60"
        >
          Share
        </button>
        <Link
          href={s.links.result}
          className="flex min-h-14 items-center justify-center rounded-xl border-2 border-white px-5 text-lg font-bold"
        >
          See full result
        </Link>
        <Link href={`${s.links.result}#share`} className="py-2 text-center text-sm underline underline-offset-4">
          Add your own photo
        </Link>
      </div>
    </div>
  );
}
