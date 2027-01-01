"use client";

import { useState } from "react";

import { DollarField, fmtUsd, inputClass } from "@/components/promoter/payout-fields";
import { ordinal } from "@/lib/ordinal";
import {
  isPrizeTeam,
  MAX_PRIZE_PLACE,
  sortPrizes,
  totalPrizeCostCents,
  totalPrizeValueCents,
  type PrizeListItem,
  type PrizeTeam,
} from "@/lib/prizes/types";

const EVERY_TEAM = "every";

/** Producer's prize list: what each prize is, what it is worth, and which team and place wins it. */
export function PrizeListEditor({
  prizes,
  teams,
  teamsAreEstimate,
  required,
  onChange,
}: {
  prizes: PrizeListItem[];
  teams: string[];
  /** True while the team count follows finishers, so it can still change on race day. */
  teamsAreEstimate: boolean;
  /** True for a prizes-only race, where the list is the whole payout. */
  required: boolean;
  onChange: (prizes: PrizeListItem[]) => void;
}) {
  const [item, setItem] = useState("");
  const [valueCents, setValueCents] = useState(0);
  const [costCents, setCostCents] = useState(0);
  const [donated, setDonated] = useState(false);
  const [team, setTeam] = useState(EVERY_TEAM);
  const [place, setPlace] = useState("1");
  const [error, setError] = useState<string | null>(null);

  const raceTeams = teams.filter(isPrizeTeam);
  const sorted = sortPrizes(prizes);
  const stranded = prizes.filter((p) => !raceTeams.includes(p.team));
  const chosenTeam = team === EVERY_TEAM || teams.includes(team) ? team : EVERY_TEAM;

  function add() {
    const name = item.trim();
    const placeNumber = Number(place);
    if (!name) return setError("Name the prize, like Garmin watch.");
    if (valueCents <= 0) return setError("Enter the retail value so the prize counts in the totals.");
    if (!donated && costCents <= 0) return setError("Enter what the prize actually cost, or check Donated.");
    if (!Number.isInteger(placeNumber) || placeNumber < 1 || placeNumber > MAX_PRIZE_PLACE) {
      return setError(`Place must be a whole number from 1 to ${MAX_PRIZE_PLACE}.`);
    }
    const winners: PrizeTeam[] = isPrizeTeam(chosenTeam) ? [chosenTeam] : raceTeams;
    onChange([
      ...prizes,
      ...winners.map((t) => ({
        id: crypto.randomUUID(),
        item: name,
        value_cents: valueCents,
        cost_cents: donated ? 0 : costCents,
        team: t,
        place: placeNumber,
      })),
    ]);
    setError(null);
    setItem("");
    setValueCents(0);
    setCostCents(0);
    setDonated(false);
  }

  return (
    <section className="rounded-xl border border-[#1E3A5F]/10 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-[#1E3A5F]">Prize List</h2>
        {prizes.length > 0 ? (
          <p className="text-sm font-semibold tabular-nums text-[#1E3A5F]">
            {prizes.length} {prizes.length === 1 ? "prize" : "prizes"}, {fmtUsd(totalPrizeCostCents(prizes))} actual cost,{" "}
            {fmtUsd(totalPrizeValueCents(prizes))} retail
          </p>
        ) : null}
      </div>
      <p className="mt-1 text-sm text-[#1E3A5F]/75">
        {required
          ? "This list is the payout. Each prize goes to the runner who finishes in that team and place."
          : "Optional. Prizes here are won on top of the cash."}
      </p>

      <form
        className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_5rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label className="block text-sm font-medium text-[#1E3A5F]">
          Prize
          <input
            className={inputClass}
            value={item}
            maxLength={120}
            placeholder="Yeti cooler"
            onChange={(e) => setItem(e.target.value)}
          />
        </label>
        <DollarField
          label="Actual cost (each)"
          cents={donated ? 0 : costCents}
          onChangeCents={setCostCents}
          disabled={donated}
        />
        <DollarField label="Retail value (each)" cents={valueCents} onChangeCents={setValueCents} />
        <label className="block text-sm font-medium text-[#1E3A5F]">
          Team
          <select className={inputClass} value={chosenTeam} onChange={(e) => setTeam(e.target.value)}>
            <option value={EVERY_TEAM}>Every team</option>
            {raceTeams.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-[#1E3A5F]">
          Place
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_PRIZE_PLACE}
            className={`${inputClass} tabular-nums`}
            value={place}
            onChange={(e) => setPlace(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A5F]/90"
        >
          Add prize
        </button>
        <label className="flex items-center gap-2 text-sm text-[#1E3A5F] sm:col-span-2 lg:col-span-full">
          <input
            type="checkbox"
            checked={donated}
            onChange={(e) => setDonated(e.target.checked)}
            className="h-4 w-4 accent-[#E87722]"
          />
          Donated, so it cost us nothing
        </label>
      </form>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {teamsAreEstimate && prizes.length > 0 ? (
        <p className="mt-4 text-sm text-[#1E3A5F]/75">
          The number of teams can still change with the finishers. To buy prizes for a fixed number of teams, pick the
          number under Payout Schedule.
        </p>
      ) : null}

      {stranded.length > 0 ? (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          {stranded.length === 1 ? "One prize is" : `${stranded.length} prizes are`} set for a team this race
          {teamsAreEstimate
            ? ` won't have at the current estimate. Nobody wins ${stranded.length === 1 ? "it" : "them"} unless more runners finish.`
            : ` no longer has. Remove ${stranded.length === 1 ? "it" : "them"} or raise the number of teams before you save.`}
        </p>
      ) : null}

      {sorted.length > 0 ? (
        <ul className="mt-5 max-h-96 divide-y divide-[#1E3A5F]/10 overflow-y-auto rounded-lg border border-[#1E3A5F]/10 text-sm">
          {sorted.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-[#1E3A5F]">
              <span className="min-w-0 flex-1 sm:flex sm:gap-3">
                <span className="block shrink-0 font-semibold sm:w-24">
                  {p.team} {ordinal(p.place)}
                </span>
                <span className="block min-w-0 break-words">{p.item}</span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                {p.cost_cents > 0 ? `${fmtUsd(p.cost_cents)} cost` : "Donated"}
                <span className="block text-xs text-[#1E3A5F]/65">{fmtUsd(p.value_cents)} retail</span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${p.item} from ${p.team} ${ordinal(p.place)}`}
                className="shrink-0 rounded px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                onClick={() => onChange(prizes.filter((x) => x.id !== p.id))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-3 text-xs text-[#1E3A5F]/65">
        Changes here are kept when you press Save settings for this distance below.
      </p>
    </section>
  );
}
