"use client";

import { fmtUsd } from "@/components/promoter/payout-fields";
import { DIVISION_COLORS } from "@/components/results/DivisionBadge";
import { PAYOUT_FORMAT_NAMES, type PayoutFormat } from "@/lib/payout/formats";
import type { DivisionPayoutResult, PayoutCalculationResult } from "@/lib/payout/types";
import { totalPrizeValueCents, type PrizeListItem } from "@/lib/prizes/types";

/** Whole dollars keep both formats side by side on a phone; exact checks are listed further down. */
const fmtWhole = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;

const paidPlaces = (d: DivisionPayoutResult) => d.places.filter((p) => p.amountCents > 0).length;

/** One team's cell: its money, then how that breaks into checks. */
function TeamMoney({ team, selected }: { team: DivisionPayoutResult; selected: boolean }) {
  const places = paidPlaces(team);
  return (
    <td className={`px-2 py-2.5 sm:px-3 text-right align-top ${selected ? "bg-[#fff4ea]" : ""}`}>
      <span className="font-semibold tabular-nums text-[#1E3A5F]">{fmtWhole(team.poolCents)}</span>
      {places > 0 ? (
        <span className="block text-xs tabular-nums text-[#1E3A5F]/65">
          <span className="block sm:inline">1st {fmtWhole(team.places[0].amountCents)},</span> pays {places}
        </span>
      ) : null}
    </td>
  );
}

/**
 * The producer's side-by-side: what every team gets under each cash format, for this race's own
 * numbers, plus the prizes-only choice.
 */
export function PayoutFormatPicker({
  format,
  onChange,
  even,
  teamSize,
  addOnTeam,
  entryCount,
  entryFeeCents,
  entryFeeTopUp,
  onChangeEntryFeeTopUp,
  prizes,
}: {
  format: PayoutFormat;
  onChange: (format: PayoutFormat) => void;
  even: PayoutCalculationResult;
  teamSize: PayoutCalculationResult;
  /** Team that receives the flat-dollar add-on. */
  addOnTeam: string;
  entryCount: number;
  entryFeeCents: number;
  entryFeeTopUp: boolean;
  onChangeEntryFeeTopUp: (on: boolean) => void;
  prizes: PrizeListItem[];
}) {
  const addOnCents = even.eliteDivisionCarveCents;
  const addOn = addOnCents > 0 ? `, plus ${fmtUsd(addOnCents)} added to the ${addOnTeam} Team` : "";
  const prizeValueCents = totalPrizeValueCents(prizes);
  /** Prizes-only races spend the runners' money on prizes. No incentives or add-on come out of it. */
  const prizeBudgetCents = even.racersPotCents + even.trueAddedMoneyCents;

  const options: { value: PayoutFormat; description: string }[] = [
    { value: "even", description: `Equal money to each team${addOn}.` },
    { value: "team_size", description: `Each team's money matches its share of the runners${addOn}.` },
    { value: "prizes", description: "No cash. Runners win what is on your prize list." },
  ];

  return (
    <section className="rounded-xl border border-[#1E3A5F]/10 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-display text-lg font-semibold text-[#1E3A5F]">How This Race Pays</h2>

      <fieldset className="mt-4 grid gap-3 md:grid-cols-3">
        <legend className="sr-only">Payout format</legend>
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition-colors focus-within:ring-2 focus-within:ring-[#E87722]/40 ${
              format === o.value
                ? "border-[#E87722] bg-[#fff8f3]"
                : "border-[#1E3A5F]/15 hover:border-[#1E3A5F]/40"
            }`}
          >
            <input
              type="radio"
              name="payout-format"
              value={o.value}
              checked={format === o.value}
              onChange={() => onChange(o.value)}
              className="mt-1 h-4 w-4 shrink-0 accent-[#E87722]"
            />
            <span>
              <span className="block font-semibold text-[#1E3A5F]">{PAYOUT_FORMAT_NAMES[o.value]}</span>
              <span className="mt-0.5 block text-sm text-[#1E3A5F]/75">{o.description}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {format === "prizes" ? (
        <div className="mt-4 rounded-lg border border-[#1E3A5F]/15 bg-[#fafbfc] px-4 py-3 text-sm text-[#1E3A5F]">
          <dl className="space-y-1.5">
            <div className="flex justify-between gap-4">
              <dt>Prize budget</dt>
              <dd className="font-semibold tabular-nums">{fmtUsd(prizeBudgetCents)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Prize list, at retail value</dt>
              <dd className="font-semibold tabular-nums">{fmtUsd(prizeValueCents)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-[#1E3A5F]/15 pt-1.5 font-semibold">
              <dt>{prizeValueCents > prizeBudgetCents ? "Over budget" : "Left to spend"}</dt>
              <dd className={`tabular-nums ${prizeValueCents > prizeBudgetCents ? "text-red-700" : "text-emerald-800"}`}>
                {fmtUsd(Math.abs(prizeBudgetCents - prizeValueCents))}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-xs leading-relaxed text-[#1E3A5F]/70">
            The budget is the runners&apos; share of entry fees plus any added money, for {entryCount}{" "}
            {entryCount === 1 ? "entry" : "entries"}. Donated or discounted prizes can take the list over budget.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 overflow-x-auto rounded-lg border border-[#1E3A5F]/10">
            <table className="w-full text-sm">
              <thead className="bg-[#fafbfc] text-xs text-[#1E3A5F]/70">
                <tr>
                  <th scope="col" className="px-2 py-2 sm:px-3 text-left font-semibold">
                    Team
                  </th>
                  <th scope="col" className="px-2 py-2 sm:px-3 text-right font-semibold">
                    Runners
                  </th>
                  <th scope="col" className="px-2 py-2 sm:px-3 text-right font-semibold">
                    Even Team
                  </th>
                  <th scope="col" className="px-2 py-2 sm:px-3 text-right font-semibold">
                    Team Size
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A5F]/10">
                {teamSize.divisions.map((d, i) => (
                  <tr key={d.label}>
                    <th scope="row" className="px-2 py-2.5 sm:px-3 text-left align-top font-semibold text-[#1E3A5F]">
                      <span
                        aria-hidden
                        className="mr-2 hidden h-2.5 w-2.5 rounded-full sm:inline-block"
                        style={{ backgroundColor: DIVISION_COLORS[d.label]?.base }}
                      />
                      {d.label}
                    </th>
                    <td className="px-2 py-2.5 sm:px-3 text-right align-top tabular-nums text-[#1E3A5F]">{d.runnerCount}</td>
                    <TeamMoney team={even.divisions[i]} selected={format === "even"} />
                    <TeamMoney team={d} selected={format === "team_size"} />
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-[#1E3A5F]/20 bg-[#fafbfc] font-semibold text-[#1E3A5F]">
                <tr>
                  <th scope="row" className="px-2 py-2.5 sm:px-3 text-left">
                    Total
                  </th>
                  <td className="px-2 py-2.5 sm:px-3 text-right tabular-nums">{entryCount}</td>
                  <td className="px-2 py-2.5 sm:px-3 text-right tabular-nums">{fmtWhole(even.contestantPoolCents)}</td>
                  <td className="px-2 py-2.5 sm:px-3 text-right tabular-nums">{fmtWhole(teamSize.contestantPoolCents)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#1E3A5F]/65">
            Runners per team is an estimate from a typical field. Real team sizes are set by the finish times, so Team
            Size amounts will move on race day.
          </p>

          <label className="mt-4 flex items-start gap-3 text-sm text-[#1E3A5F]">
            <input
              type="checkbox"
              checked={entryFeeTopUp}
              onChange={(e) => onChangeEntryFeeTopUp(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#E87722]"
            />
            <span>
              <span className="font-semibold">
                Last paid place gets the {entryFeeCents > 0 ? `${fmtUsd(entryFeeCents)} ` : ""}entry fee back
              </span>
              <span className="block text-[#1E3A5F]/70">
                Topped up from that team&apos;s own 1st-place check. If the pot is too thin, the smaller check is paid.
              </span>
            </span>
          </label>
        </>
      )}
    </section>
  );
}
