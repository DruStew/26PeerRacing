"use client";

import { useState } from "react";

import css from "./home.module.css";

export function RaceNewsForm() {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setState("sending");
    setMessage("");
    let error = "That didn't go through. Please try again.";
    try {
      const res = await fetch("/api/race-news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.get("email"), website: data.get("website") }),
      });
      const body = (await res.json()) as { ok: boolean; error?: string };
      if (body.ok) {
        setState("done");
        return;
      }
      if (body.error) error = body.error;
    } catch {
      // Offline or a bad response: keep the general message.
    }
    setState("idle");
    setMessage(error);
  }

  if (state === "done") {
    return (
      <p role="status" className={css.done}>
        You&apos;re on the list. We&apos;ll email you when the first race has a date.
      </p>
    );
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="race-news-email">Your email</label>
      <div>
        <input
          id="race-news-email"
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          placeholder="you@example.com"
        />
        <button type="submit" className={css.btn} disabled={state === "sending"}>
          {state === "sending" ? "Sending" : "Tell me first"}
        </button>
      </div>
      {/* Hidden from people; bots fill it in. */}
      <input className={css.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <p className={css.msg} role="status">
        {message}
      </p>
    </form>
  );
}
