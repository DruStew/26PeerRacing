/** Miles in a distance label ("10 mile", "5K", "Half Marathon"), or null when the label doesn't say. */
export function milesFromLabel(label: string): number | null {
  const s = label.trim().toLowerCase();
  if (/\brelay\b/.test(s)) return null;
  const m = /(\d+(?:\.\d+)?)\s*-?\s*(km|k|kilometers?|miles?|miler|mi)\b/.exec(s);
  if (m) {
    const n = Number(m[1]);
    if (!(n > 0)) return null;
    return m[2].startsWith("k") ? n / 1.609344 : n;
  }
  if (/\bhalf[\s-]?marathon\b/.test(s)) return 13.1094;
  if (/\bmarathon\b/.test(s) && !/\bultra/.test(s)) return 26.2188;
  return null;
}

/** "10:14" per mile, or null when the distance isn't known. */
export function pacePerMile(finishTimeMs: number | null, label: string): string | null {
  const miles = milesFromLabel(label);
  if (!miles || finishTimeMs == null || finishTimeMs <= 0) return null;
  const sec = Math.round(finishTimeMs / 1000 / miles);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}
