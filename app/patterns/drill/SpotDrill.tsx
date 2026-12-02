"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { gradeSpotAnswer, startSpotDrill } from "@/app/actions";
import { MathText } from "@/components/MathText";
import type { SpotGrade, SpotItem } from "@/lib/patterns/drill";

type Answer = { item: SpotItem; chosen: string; ms: number; grade: SpotGrade };
type Saved = { right: number; total: number; quick: number; rounds: number };

const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const KEY = (day: string) => `eigen.spot.${day}`;

function readSaved(day: string): Saved | null {
  try {
    const raw = localStorage.getItem(KEY(day));
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}
function writeSaved(day: string, s: Saved) {
  try {
    localStorage.setItem(KEY(day), JSON.stringify(s));
  } catch {
    /* private window: the result just isn't remembered */
  }
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function SpotDrill({ quickMs }: { quickMs: number }) {
  const [day] = useState(localDay);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [items, setItems] = useState<SpotItem[] | null>(null);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [current, setCurrent] = useState<Answer | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shownAt = useRef(0);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const recorded = useRef<SpotItem[] | null>(null);

  useEffect(() => setSaved(readSaved(day)), [day]);

  const start = useCallback(async () => {
    setError(null);
    setAnswers([]);
    setCurrent(null);
    setI(0);
    const r = await startSpotDrill({ day, round: readSaved(day)?.rounds ?? 0 });
    if ("error" in r) setError(r.error);
    else setItems(r.items);
  }, [day]);

  const item = items?.[i] ?? null;
  const done = items !== null && i >= items.length;

  useEffect(() => {
    if (item && !current) shownAt.current = performance.now();
  }, [item, current]);

  const pick = useCallback(
    async (optionId: string) => {
      if (!item || current || pending) return;
      const ms = performance.now() - shownAt.current;
      setPending(true);
      const g = await gradeSpotAnswer({ itemId: item.id, optionId });
      setPending(false);
      if ("error" in g) {
        setError(g.error);
        return;
      }
      const a = { item, chosen: optionId, ms, grade: g };
      setCurrent(a);
      setAnswers((xs) => [...xs, a]);
    },
    [item, current, pending],
  );

  const next = useCallback(() => {
    setCurrent(null);
    setI((k) => k + 1);
  }, []);

  useEffect(() => {
    if (current) nextBtn.current?.focus();
  }, [current]);

  // Keys 1 to 4 pick an option, so fast answers aren't slowed by the mouse.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!item || current || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= item.options.length) pick(item.options[n - 1].id);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, current, pick]);

  // Remember today's result on this device once a round ends.
  useEffect(() => {
    if (!done || !items || recorded.current === items) return;
    recorded.current = items;
    const right = answers.filter((a) => a.grade.correct).length;
    const quick = answers.filter((a) => a.grade.correct && a.ms <= quickMs).length;
    const prev = readSaved(day);
    const s = { right: (prev?.right ?? 0) + right, total: (prev?.total ?? 0) + answers.length, quick: (prev?.quick ?? 0) + quick, rounds: (prev?.rounds ?? 0) + 1 };
    writeSaved(day, s);
    setSaved(s);
  }, [done, items, answers, day, quickMs]);

  if (error) return <p className="feedback feedback-warn">{error}</p>;

  if (!items) {
    return (
      <div className="space-y-4 border-t border-[var(--fg)] pt-5">
        <ul className="list-disc space-y-1 pl-5 text-[var(--muted)]">
          <li>20 quick examples, from everyday life and from sections you have read.</li>
          <li>Don&rsquo;t solve anything. Just name the big pattern underneath.</li>
          <li>Go with your first instinct. Speed matters: a right answer in under {quickMs / 1000} seconds counts as automatic.</li>
          <li>Keys 1 to 4 pick an answer; Enter moves on.</li>
        </ul>
        {saved && (
          <p className="text-sm">
            Today so far: {saved.right} of {saved.total} right, {saved.quick} automatic, over {saved.rounds} round{saved.rounds === 1 ? "" : "s"}.
          </p>
        )}
        <button type="button" className="btn" onClick={start}>
          {saved ? "Another round" : "Start today's drill"}
        </button>
      </div>
    );
  }

  if (done) {
    const right = answers.filter((a) => a.grade.correct);
    const quick = right.filter((a) => a.ms <= quickMs);
    const missed = new Map<string, Answer>();
    for (const a of answers) if (!a.grade.correct && !missed.has(a.grade.answer.id)) missed.set(a.grade.answer.id, a);
    const slow = new Map<string, Answer>();
    for (const a of right) if (a.ms > quickMs && !missed.has(a.grade.answer.id) && !slow.has(a.grade.answer.id)) slow.set(a.grade.answer.id, a);
    return (
      <div className="space-y-6 border-t border-[var(--fg)] pt-5">
        <div>
          <p className="font-serif text-3xl font-semibold">
            {right.length} of {answers.length} right
          </p>
          <p className="mt-1 text-[var(--muted)]">
            {quick.length} automatic (right in under {quickMs / 1000} s) · typical time {secs(median(answers.map((a) => a.ms)))}
          </p>
        </div>
        {missed.size > 0 && (
          <section>
            <h2 className="tb-label">Missed: look at these again</h2>
            <ul className="mt-2 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {[...missed.values()].map((a) => (
                <li key={a.grade.answer.id} className="py-3">
                  <Link href={`/patterns#${a.grade.answer.id}`} className="font-semibold hover:text-[var(--accent)]">
                    {a.grade.answer.name}
                  </Link>
                  <p className="text-sm text-[var(--muted)]">Spot it: {a.grade.answer.spot}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
        {slow.size > 0 && (
          <section>
            <h2 className="tb-label">Right, but not automatic yet</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {[...slow.values()].map((a) => `${a.grade.answer.name} (${secs(a.ms)})`).join(" · ")}
            </p>
          </section>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn" onClick={start}>
            Another round
          </button>
          <Link href="/patterns" className="btn btn-ghost">
            All patterns
          </Link>
        </div>
      </div>
    );
  }

  const g = current?.grade;
  return (
    <div className="space-y-4 border-t border-[var(--fg)] pt-5">
      <p className="tb-label flex justify-between gap-2">
        <span>{item!.source}</span>
        <span className="tabular-nums">
          {i + 1} of {items.length}
        </span>
      </p>
      <MathText as="div" text={item!.prompt} className="min-h-[4.5rem] font-serif text-xl leading-relaxed" />
      <p className="text-sm text-[var(--muted)]">Which big pattern is this?</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {item!.options.map((o, k) => {
          const state = !g ? "" : o.id === g.answer.id ? "opt-right" : o.id === current!.chosen ? "opt-wrong" : "opt-dim";
          return (
            <button key={o.id} type="button" disabled={!!current || pending} onClick={() => pick(o.id)} className={`option ${state}`}>
              <span className="mr-2 text-sm text-[var(--muted)] tabular-nums">{k + 1}</span>
              {o.name}
            </button>
          );
        })}
      </div>
      {g && (
        <div className={`feedback ${g.correct ? "feedback-ok" : "feedback-bad"}`}>
          <p className="font-semibold">
            {g.correct ? "Yes" : "Not quite"}: {g.answer.name} <span className="font-normal text-[var(--muted)]">· {secs(current!.ms)}</span>
          </p>
          <p className="text-sm">{g.answer.idea}</p>
          {g.also.length > 0 && <p className="mt-1 text-sm text-[var(--muted)]">This section also uses: {g.also.map((a) => a.name).join(", ")}.</p>}
          {g.seeAlso.length > 0 && (
            <p className="mt-1 text-sm text-[var(--muted)]">
              Also in:{" "}
              {g.seeAlso.map((s, k) => (
                <span key={s.id}>
                  {k > 0 && ", "}
                  <Link href={`/learn/${s.id}`} className="underline underline-offset-2 hover:text-[var(--fg)]">
                    {s.number} {s.title}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </div>
      )}
      {current && (
        <button ref={nextBtn} type="button" className="btn" onClick={next}>
          {i + 1 < items.length ? "Next" : "See results"}
        </button>
      )}
      <div className="h-1 w-full bg-[var(--border)]" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={answers.length}>
        <div className="h-1 bg-[var(--fg)] transition-[width]" style={{ width: `${(answers.length / items.length) * 100}%` }} />
      </div>
    </div>
  );
}
