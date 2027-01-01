"use client";

import { useState } from "react";

import type { AlgorithmEntry } from "@/lib/algorithm";
import { ordinal } from "@/lib/ordinal";
import type { PrizeMatch } from "@/lib/prizes/match";

const GROUP_LABELS = { main: "", female: "Female ", military: "Military " } as const;

const fmtUsd = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

/** Who takes home which prize, matched live from the finish times, with a copy button for posting. */
export function PrizeWinnersPanel({
  matches,
  raceLabel,
  prizesOnly,
}: {
  matches: PrizeMatch<AlgorithmEntry>[];
  raceLabel: string;
  prizesOnly: boolean;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  if (matches.length === 0) {
    return prizesOnly ? (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        This race pays prizes only, but its prize schedule is empty. Add prizes on the payout calculator before publishing.
      </p>
    ) : null;
  }

  const won = matches.filter((m) => m.winner !== null);
  const valueCents = won.reduce((sum, m) => sum + m.prize.retail_value_cents, 0);
  const costCents = won.reduce((sum, m) => sum + m.prize.cost_cents, 0);
  const spot = (m: PrizeMatch<AlgorithmEntry>) => `${GROUP_LABELS[m.category]}${m.division} ${ordinal(m.place)}`;

  async function copyList() {
    const lines = won.map((m) => `${spot(m)}: ${m.winner?.firstName} ${m.winner?.lastName}, ${m.prize.prize_name}`);
    try {
      await navigator.clipboard.writeText([`${raceLabel} prize winners`, ...lines].join("\n"));
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <section className="rounded-xl border border-[#1E3A5F]/10 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#1E3A5F]">Prize Winners</h2>
          <p className="mt-1 text-sm text-[#1E3A5F]/75">
            {won.length} of {matches.length} prizes won, {fmtUsd(valueCents)} retail value, {fmtUsd(costCents)} actual cost
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copyList()}
          disabled={won.length === 0}
          className="rounded-md border border-[#1E3A5F]/25 px-3 py-1.5 text-sm font-semibold text-[#1E3A5F] hover:border-[#E87722] hover:text-[#E87722] disabled:opacity-50"
        >
          <span aria-live="polite">
            {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed, try again" : "Copy winners list"}
          </span>
        </button>
      </div>
      <ul className="mt-4 divide-y divide-[#1E3A5F]/10 text-sm">
        {matches.map((m) => (
          <li key={`${m.category}-${m.division}-${m.place}-${m.prize.id ?? m.prize.sort_order}`} className="grid grid-cols-[7rem_1fr_auto] items-baseline gap-x-4 gap-y-0.5 py-2 text-[#1E3A5F] sm:grid-cols-[9rem_1fr_1fr_6rem]">
            <span className="font-semibold">
              {spot(m)}
            </span>
            <span className={`col-span-2 min-w-0 break-words sm:col-span-1 ${m.winner ? "" : "text-[#1E3A5F]/65"}`}>
              {m.winner ? `${m.winner.firstName} ${m.winner.lastName}` : "Nobody finished in this spot"}
            </span>
            <span className="col-start-2 min-w-0 break-words sm:col-start-auto">{m.prize.prize_name}</span>
            <span className="text-right tabular-nums">{fmtUsd(m.prize.retail_value_cents)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
