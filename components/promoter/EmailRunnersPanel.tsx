"use client";

import { useCallback, useEffect, useState } from "react";

type Status = { configured: boolean; waiting: number; alreadySent: number; unreachable: number };

const runners = (n: number) => `${n} ${n === 1 ? "runner" : "runners"}`;

/** After publishing: email finishers a link to their team reveal. Each runner hears once per race. */
export function EmailRunnersPanel({
  eventId,
  distanceId,
  publishedAt,
}: {
  eventId: string;
  distanceId: string;
  publishedAt: string;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/promoter/events/${eventId}/results-notify`;

  const load = useCallback(async (): Promise<Status | string> => {
    try {
      const res = await fetch(`${url}?distanceId=${encodeURIComponent(distanceId)}`, { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; error?: string } & Status;
      return res.ok && json.ok ? json : (json.error ?? "Could not check who has been emailed.");
    } catch {
      return "Could not check who has been emailed.";
    }
  }, [url, distanceId]);

  // publishedAt: a re-publish can add finishers who haven't heard yet.
  useEffect(() => {
    let cancelled = false;
    void load().then((r) => {
      if (cancelled) return;
      if (typeof r === "string") setError(r);
      else setStatus(r);
    });
    return () => {
      cancelled = true;
    };
  }, [load, publishedAt]);

  async function send() {
    if (!status) return;
    if (!window.confirm(`Email ${runners(status.waiting)} that their results are official? This can't be undone.`)) return;
    setSending(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ distance_id: distanceId }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string; sent?: number };
      const sent = json.sent ?? 0;
      if (sent > 0) setNotice(`Emailed ${runners(sent)}.`);
      if (!res.ok || !json.ok) setError(json.error ?? "Could not email runners.");
    } catch {
      setError("Lost the connection. Check the counts here before you send again.");
    } finally {
      const next = await load();
      if (typeof next !== "string") setStatus(next);
      setSending(false);
    }
  }

  return (
    <div className="mt-5 border-t border-[#1E3A5F]/10 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-display text-base font-semibold text-[#1E3A5F]">Tell runners their results are official</p>
          <p className="mt-1 max-w-xl text-xs text-[#1E3A5F]/75">
            Emails each finisher a link to their team reveal. Check the results first: each runner is only emailed once
            for this race, even if you re-publish.
          </p>
          {status ? (
            <p className="mt-2 text-xs font-semibold text-[#1E3A5F]">
              {runners(status.waiting)} waiting to hear, {status.alreadySent} already emailed
              {status.unreachable > 0 ? `, ${status.unreachable} with no account or email` : ""}.
              {status.configured ? "" : " Email isn't set up on this site yet."}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          disabled={!status?.configured || status.waiting === 0 || sending}
          onClick={() => void send()}
          className="rounded-lg border-2 border-[#1E3A5F] bg-white px-5 py-2.5 text-sm font-semibold text-[#1E3A5F] transition-colors hover:border-[#E87722] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? "Emailing…" : "Email runners"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          {notice}
        </p>
      ) : null}
    </div>
  );
}
