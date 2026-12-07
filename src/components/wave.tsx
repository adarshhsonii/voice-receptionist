// A call drawn as a waveform: length follows duration, the pattern is derived from the call id, colour from outcome.
export type Tone = "ok" | "transfer" | "alert";

export const toneOf = (endedReason: string | null): Tone =>
  endedReason === "assistant-forwarded-call" ? "transfer"
  : /error|failed|timed-out/.test(endedReason ?? "") ? "alert" : "ok";

const COLOR: Record<Tone, string> = { ok: "bg-primary", transfer: "bg-amber", alert: "bg-signal" };

export function Wave({ id, seconds, tone = "ok" }: { id: string; seconds: number | null; tone?: Tone }) {
  const bars = Math.max(6, Math.min(48, Math.round((seconds ?? 10) / 5)));
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className="inline-flex h-6 items-center gap-[2px]" role="img" aria-label={`Call length ${seconds ?? 0} seconds`}>
      {Array.from({ length: bars }, (_, i) => {
        h = (h * 1103515245 + 12345) >>> 0;
        const pct = 25 + ((h >>> 8) % 76);
        return <span key={i} className={`w-[3px] rounded-full ${COLOR[tone]}`} style={{ height: `${pct}%` }} />;
      })}
    </span>
  );
}
