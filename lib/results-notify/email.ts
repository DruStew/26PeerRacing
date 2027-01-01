import "server-only";

import { createHash } from "node:crypto";

const DEFAULT_FROM = "Peer Racing <noreply@peerracing.com>";

/** Resend takes at most 100 emails in one batch call. */
export const EMAIL_BATCH_SIZE = 100;

export type ResultsEmail = { userId: string; to: string; firstName: string | null };

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resultsEmailHtml(args: { firstName: string | null; raceName: string; distanceLabel: string; link: string }) {
  const name = args.firstName?.trim();
  const link = escapeHtml(args.link);
  return `<!DOCTYPE html>
<html lang="en">
<body style="font-family:system-ui,sans-serif;color:#1E3A5F;line-height:1.5;">
  <p>You ran your race${name ? `, ${escapeHtml(name)}` : ""}. The results for ${escapeHtml(args.raceName)}, ${escapeHtml(args.distanceLabel)}, are official.</p>
  <h1 style="margin:24px 0 0;font-size:24px;line-height:1.2;">Which team did you land on?</h1>
  <p style="margin:20px 0;">
    <a href="${link}" style="display:inline-block;background:#E87722;color:#14202E;text-decoration:none;padding:14px 22px;border-radius:8px;font-weight:700;">
      See your team reveal
    </a>
  </p>
  <p style="font-size:13px;color:#64748b;">If the button does not work, copy and paste this URL into your browser:</p>
  <p style="font-size:13px;word-break:break-all;">${link}</p>
</body>
</html>`;
}

export function emailIsConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

/** Send one batch. It all goes or none of it does. */
export async function sendResultsEmails(args: {
  recipients: ResultsEmail[];
  distanceId: string;
  raceName: string;
  distanceLabel: string;
  link: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { ok: false, error: "Email is not configured (missing RESEND_API_KEY)." };

  // Retrying the same batch after a dropped connection must not send it twice.
  const batchHash = createHash("sha256")
    .update(args.recipients.map((r) => r.userId).sort().join(","))
    .digest("hex")
    .slice(0, 32);

  try {
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `results-${args.distanceId}-${batchHash}`,
      },
      body: JSON.stringify(
        args.recipients.map((r) => ({
          from: process.env.AUTH_EMAIL_FROM?.trim() || DEFAULT_FROM,
          to: [r.to],
          subject: `Your ${args.raceName} results are official`,
          html: resultsEmailHtml({ ...args, firstName: r.firstName }),
        })),
      ),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, error: body.message ?? `Email send failed (HTTP ${res.status})` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Email send failed." };
  }
}
