"use client";

import { useState } from "react";

import { fmtUsd } from "@/components/promoter/payout-fields";
import type { AlgorithmEntry } from "@/lib/algorithm";
import { ordinal } from "@/lib/ordinal";
import type { PrizeMatch } from "@/lib/prizes/match";

/** Who takes home which prize, matched live from the finish times, with a copy button for posting. */
export function PrizeWinnersPanel({
  matches,
  valueCents,
  costCents,
  raceLabel,
  prizesOnly,
}: {
  matches: PrizeMatch<AlgorithmEntry>[];
  valueCents: number;
  costCents: number;
  raceLabel: string;
  prizesOnly: boolean;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  if (matches.length === 0) {
    return prizesOnly ? (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        This race pays prizes only, but its prize list is empty. Add prizes on the payout calculator before publishing.
      </p>
    ) : null;
  }

  const won = matches.filter((m) => m.winner !== null).length;

  async function copyList() {
    const lines = matches.flatMap(({ prize, winner }) =>
      winner
        ? [`${prize.team} ${ordinal(prize.place)}: ${winner.firstName} ${winner.lastName}, ${prize.item}`]
        : [],
    );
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
            {won} of {matches.length} prizes won, {fmtUsd(valueCents)} retail value, {fmtUsd(costCents)} actual cost
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copyList()}
          disabled={won === 0}
          className="rounded-md border border-[#1E3A5F]/25 px-3 py-1.5 text-sm font-semibold text-[#1E3A5F] hover:border-[#E87722] hover:text-[#E87722] disabled:opacity-50"
        >
          <span aria-live="polite">
            {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed, try again" : "Copy winners list"}
          </span>
        </button>
      </div>
      <ul className="mt-4 divide-y divide-[#1E3A5F]/10 text-sm">
        {matches.map(({ prize, winner }) => (
          <li key={prize.id} className="grid grid-cols-[6rem_1fr_auto] items-baseline gap-x-4 gap-y-0.5 py-2 text-[#1E3A5F] sm:grid-cols-[6rem_1fr_1fr_6rem]">
            <span className="font-semibold">
              {prize.team} {ordinal(prize.place)}
            </span>
            <span className={`col-span-2 min-w-0 break-words sm:col-span-1 ${winner ? "" : "text-[#1E3A5F]/65"}`}>
              {winner ? `${winner.firstName} ${winner.lastName}` : "Nobody finished in this spot"}
            </span>
            <span className="col-start-2 min-w-0 break-words sm:col-start-auto">{prize.item}</span>
            <span className="text-right tabular-nums">{fmtUsd(prize.value_cents)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
