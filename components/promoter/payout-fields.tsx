"use client";

import { useState } from "react";

export function fmtUsd(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}

export const inputClass =
  "mt-1 w-full rounded-lg border border-[#1E3A5F]/20 bg-white px-3 py-2 text-sm text-[#1E3A5F] focus:border-[#E87722] focus:outline-none focus:ring-2 focus:ring-[#E87722]/25";

/** Allow typing whole-dollar amounts naturally (e.g. 100 → $100) without per-keystroke reformatting. */
function sanitizeDollarInput(raw: string): string {
  const s = raw.replace(/[$,\s]/g, "").replace(/[^\d.]/g, "");
  if (s === "") return "";
  const firstDot = s.indexOf(".");
  if (firstDot === -1) return s;
  const intPart = s.slice(0, firstDot).replace(/\./g, "");
  let decPart = s.slice(firstDot + 1).replace(/\./g, "");
  decPart = decPart.slice(0, 2);
  if (decPart.length > 0) return `${intPart}.${decPart}`;
  return `${intPart}.`;
}

function parseDollarStringToCents(s: string): number {
  const t = s.trim();
  if (t === "" || t === ".") return 0;
  const n = parseFloat(t);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

function centsToDollarInputString(cents: number): string {
  if (cents <= 0) return "";
  const d = cents / 100;
  if (Number.isInteger(d)) return String(d);
  return d.toFixed(2);
}

export function DollarField({
  label,
  hint,
  cents,
  onChangeCents,
  disabled,
}: {
  label: string;
  hint?: string;
  cents: number;
  onChangeCents: (n: number) => void;
  disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");

  const displayValue = focused ? draft : centsToDollarInputString(cents);

  return (
    <label className={`block text-sm font-medium text-[#1E3A5F] ${disabled ? "opacity-70" : ""}`}>
      {label}
      {hint ? <span className="mt-0.5 block text-xs font-normal text-[#1E3A5F]/60">{hint}</span> : null}
      <div className="relative mt-1">
        <span
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[#1E3A5F]/50"
          aria-hidden
        >
          $
        </span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          className={`${inputClass} pl-8 tabular-nums`}
          value={displayValue}
          onFocus={() => {
            setFocused(true);
            setDraft(centsToDollarInputString(cents));
          }}
          onBlur={() => {
            setFocused(false);
            setDraft((d) => {
              const centsVal = parseDollarStringToCents(d);
              // Never call parent setState inside another component's setState updater — it can run during render.
              queueMicrotask(() => onChangeCents(centsVal));
              return "";
            });
          }}
          onChange={(e) => {
            const next = sanitizeDollarInput(e.target.value);
            setDraft(next);
            onChangeCents(parseDollarStringToCents(next));
          }}
        />
      </div>
    </label>
  );
}
