"use client";

import { useState } from "react";

export function CopyEmailsButton({ emails }: { emails: string[] }) {
  const [label, setLabel] = useState("Copy all emails");

  async function copy() {
    try {
      await navigator.clipboard.writeText(emails.join(", "));
      setLabel("Copied");
    } catch {
      setLabel("Couldn't copy. Select them below.");
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center justify-center rounded-md bg-[#E87722] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E87722]/90"
    >
      {label}
    </button>
  );
}
