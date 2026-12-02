"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { startPatternTest, submitPatternTest, type PatternTestResult } from "@/app/actions";
import { MathText } from "@/components/MathText";
import type { SpotItem } from "@/lib/patterns/drill";
import { parseAnswer } from "@/lib/patterns/problems";

const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const monthName = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });

type Answer = { itemId: string; optionId: string; ms: number };

export function PatternTest({ quickMs }: { quickMs: number }) {
  const [day] = useState(localDay);
  const [phase, setPhase] = useState<"loading" | "ready" | "taken" | "running" | "sending" | "done">("loading");
  const [month, setMonth] = useState("");
  const [items, setItems] = useState<SpotItem[]>([]);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [result, setResult] = useState<PatternTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shownAt = useRef(0);
  const [typed, setTyped] = useState("");
  const [typedError, setTypedError] = useState<string | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    startPatternTest({ day }).then((r) => {
      if ("error" in r) return setError(r.error);
      setMonth(r.month);
      if ("taken" in r) return setPhase("taken");
      setItems(r.items);
      setPhase("ready");
    });
  }, [day]);

  useEffect(() => {
    if (phase === "running") shownAt.current = performance.now();
  }, [phase, i]);

  const submit = useCallback(
    async (all: Answer[]) => {
      setPhase("sending");
      const r = await submitPatternTest({ day, answers: all, durationSec: (performance.now() - startedAt.current) / 1000 });
      if ("error" in r) {
        setError(r.error);
        return;
      }
      setResult(r);
      setPhase("done");
    },
    [day],
  );

  const pick = useCallback(
    (optionId: string) => {
      if (phase !== "running") return;
      const a = { itemId: items[i].id, optionId, ms: performance.now() - shownAt.current };
      const all = [...answers, a];
      setAnswers(all);
      setTyped("");
      setTypedError(null);
      if (all.length === items.length) submit(all);
      else setI(i + 1);
    },
    [phase, items, i, answers, submit],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (phase !== "running" || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= (items[i]?.options.length ?? 0)) {
        e.preventDefault();
        pick(items[i].options[n - 1].id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, items, i, pick]);

  if (error) return <p className="feedback feedback-warn">{error}</p>;
  if (phase === "loading") return <p className="text-[var(--muted)]">Getting this month&rsquo;s test…</p>;

  if (phase === "taken")
    return (
      <div className="space-y-4 border-t border-[var(--fg)] pt-5">
        <p>You have taken the test for {monthName(month)}. The next one opens on the 1st.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/patterns/me" className="btn">See your results</Link>
          <Link href="/patterns/drill" className="btn-ghost">Daily drill</Link>
        </div>
      </div>
    );

  if (phase === "ready")
    return (
      <div className="space-y-4 border-t border-[var(--fg)] pt-5">
        <ul className="list-disc space-y-1 pl-5 text-[var(--muted)]">
          <li>{items.length} questions, one at a time. Name the big pattern under each situation; the last few are problems to solve, with no pattern named.</li>
          <li>No feedback until the end. Go with your first instinct: a fast right answer (about {quickMs / 1000} seconds for a short situation, a little longer for long ones) counts as automatic.</li>
          <li>Keys 1 to 4 pick an answer. Your answer is final once picked.</li>
        </ul>
        <button
          type="button"
          className="btn"
          onClick={() => {
            startedAt.current = performance.now();
            setPhase("running");
          }}
        >
          Start the {monthName(month)} test
        </button>
      </div>
    );

  if (phase === "running" || phase === "sending") {
    const item = items[Math.min(i, items.length - 1)];
    return (
      <div className="space-y-4 border-t border-[var(--fg)] pt-5">
        <p className="tb-label flex justify-between gap-2">
          <span>New situation</span>
          <span className="tabular-nums">
            {Math.min(i + 1, items.length)} of {items.length}
          </span>
        </p>
        <MathText as="div" text={item.prompt} className="min-h-[4.5rem] font-serif text-xl leading-relaxed" />
        <p className="text-sm text-[var(--muted)]">
          {item.kind === "apply" ? (item.input === "number" ? "Work it out and type your answer." : "Pick the best answer.") : "Which big pattern is this?"}
        </p>
        {item.kind === "apply" && item.input === "number" ? (
          <form
            className="flex flex-wrap items-start gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              // Checked here, so a typo can't spoil the whole test at hand-in.
              if (parseAnswer(typed) === null) return setTypedError("Type a number, like 12, 2.5 or 5/12.");
              pick(typed.trim());
            }}
          >
            <input
              key={item.id}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              disabled={phase === "sending"}
              inputMode="decimal"
              autoComplete="off"
              aria-label="Your answer"
              placeholder="e.g. 12, 2.5 or 5/12"
              className="field w-48 font-mono text-lg"
              autoFocus
            />
            <button type="submit" className="btn" disabled={phase === "sending" || !typed.trim()}>
              {Math.min(i + 1, items.length) === items.length ? "Hand in" : "Next"}
            </button>
            {typedError && <p className="w-full text-sm text-[var(--mis)]">{typedError}</p>}
          </form>
        ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {item.options.map((o, k) => (
            <button key={o.id} type="button" disabled={phase === "sending"} onClick={() => pick(o.id)} className="option">
              <span className="mr-2 text-sm tabular-nums text-[var(--muted)]">{k + 1}</span>
              {o.name}
            </button>
          ))}
        </div>
        )}
        {phase === "sending" && <p className="text-sm text-[var(--muted)]">Marking…</p>}
      </div>
    );
  }

  const r = result!;
  return (
    <div className="space-y-6 border-t border-[var(--fg)] pt-5">
      <div>
        <p className="font-serif text-3xl font-semibold">
          {r.right} of {r.total} right
        </p>
        <p className="mt-1 text-[var(--muted)]">
          {r.automatic} automatic (right and fast)
          {r.problems.total > 0 && ` · ${r.problems.right} of ${r.problems.total} problems solved without being told the pattern`}
        </p>
        {!r.saved && <p className="mt-2 text-sm text-[var(--muted)]">Results aren&rsquo;t being saved on this site yet.</p>}
      </div>
      <table className="ledger">
        <tbody>
          {r.review.map((q, k) => (
            <tr key={k}>
              <td>
                {q.prompt}
                {!q.correct && (
                  <span className="mt-1 block text-sm text-[var(--muted)]">
                    You said {q.chosen}. {q.kind === "apply" ? "The answer is" : "It is"} <span className="font-medium text-[var(--fg)]">{q.answer}</span>.
                    {q.whyNot && <span className="mt-0.5 block">{q.whyNot}</span>}
                    {q.steps.length > 0 && <span className="mt-0.5 block">{q.steps.join(" ")}</span>}
                  </span>
                )}
              </td>
              <td className={`whitespace-nowrap text-sm ${q.correct ? "" : "text-[var(--mis)]"}`}>{q.correct ? q.answer : "Missed"}</td>
              <td className="num text-sm text-[var(--muted)]">{secs(q.ms)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-3">
        <Link href="/patterns/me" className="btn">Compare with past months</Link>
        <Link href="/patterns/drill" className="btn-ghost">Daily drill</Link>
      </div>
    </div>
  );
}
