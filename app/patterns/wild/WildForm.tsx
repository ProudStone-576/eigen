"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addWildNote, type WildResult } from "@/app/actions";

const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const TONE: Record<WildResult["verdict"], string> = { fits: "feedback-ok", partly: "feedback-warn", no: "feedback-bad", unchecked: "feedback-warn" };
const HEAD: Record<WildResult["verdict"], string> = { fits: "That fits.", partly: "Partly there.", no: "Not quite this pattern.", unchecked: "Saved." };

export function WildForm({ patternId, patternName, max, checking, spot }: { patternId: string; patternName: string; max: number; checking: boolean; spot: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<WildResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    let tz: string | undefined;
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      tz = undefined;
    }
    const r = await addWildNote({ patternId, text, day: localDay(), timeZone: tz });
    setPending(false);
    if ("error" in r) return setError(r.error);
    setResult(r);
    setText("");
    router.refresh();
  }

  return (
    <section className="space-y-3">
      <form onSubmit={submit} className="space-y-2">
        <label htmlFor="wild-text" className="block font-medium">
          Where did you see {patternName.toLowerCase()} today?
        </label>
        <textarea
          id="wild-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={max}
          rows={3}
          required
          className="field w-full"
          placeholder="One real situation, in your own words."
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[var(--muted)]">
            {checking ? "The tutor checks whether it really fits. A confirmed example counts towards making the pattern automatic." : "Saved for you to look back on."}
          </p>
          <button type="submit" className="btn" disabled={pending || text.trim().length === 0}>
            {pending ? (checking ? "Checking…" : "Saving…") : checking ? "Check it" : "Save it"}
          </button>
        </div>
      </form>
      {error && <p className="feedback feedback-warn">{error}</p>}
      {result && (
        <div className={`feedback ${TONE[result.verdict]}`}>
          <p className="font-semibold">
            {HEAD[result.verdict]}
            {result.xpGained > 0 && <span className="ml-2 font-normal">+{result.xpGained} XP</span>}
          </p>
          {result.feedback && <p className="text-sm">{result.feedback}</p>}
          {!result.checked && <p className="text-sm">Check it yourself against the clue: {spot}</p>}
          {result.update && <p className="mt-1 text-sm">{result.update}</p>}
        </div>
      )}
    </section>
  );
}
