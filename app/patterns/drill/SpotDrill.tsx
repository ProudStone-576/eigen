"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { gradeSpotAnswer, startSpotDrill } from "@/app/actions";
import { MathText } from "@/components/MathText";
import { isLate, studyDay } from "@/lib/patterns/day";
import type { SpotItem } from "@/lib/patterns/drill";
import type { DrillAnswer, PatternUpdate } from "@/lib/patterns/report";

type Answer = { item: SpotItem; chosen: string; ms: number; result: DrillAnswer };
type Saved = { right: number; total: number; quick: number; rounds: number };

const localDay = () => studyDay();
const KEY = (day: string) => `eigen.spot.${day}`;
/** At most this many missed patterns come back within one drill, each this many items later. */
const MAX_AGAIN = 5;
const AGAIN_AFTER = 3;
const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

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
    /* private window: today's tally just isn't remembered on this device */
  }
}

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** The answer the item was about, for summaries. */
const leadOf = (a: Answer) => (a.result.grade.kind === "compare" ? a.result.grade.a : a.result.grade.answer);

export function SpotDrill({ quickMs }: { quickMs: number }) {
  const [day] = useState(localDay);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [items, setItems] = useState<SpotItem[] | null>(null);
  const [stored, setStored] = useState(true);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [current, setCurrent] = useState<Answer | null>(null);
  const [pending, setPending] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shownAt = useRef(0);
  const [typed, setTyped] = useState("");
  /** The answer to a pair's follow-up question ("what do they share?"). */
  const [followChosen, setFollowChosen] = useState<string | null>(null);
  const firstFollow = useRef<HTMLButtonElement>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const recorded = useRef<SpotItem[] | null>(null);
  /** Items added after a miss ("another look"), so they can be labelled and capped. */
  const againIds = useRef(new Set<string>());

  const [late, setLate] = useState(false);
  useEffect(() => {
    setSaved(readSaved(day));
    setLate(isLate());
  }, [day]);

  const start = useCallback(async () => {
    setError(null);
    setStarting(true);
    const r = await startSpotDrill({ day, round: readSaved(day)?.rounds ?? 0 });
    setStarting(false);
    if ("error" in r) return setError(r.error);
    setAnswers([]);
    setCurrent(null);
    setI(0);
    setStored(r.stored);
    againIds.current = new Set();
    setItems(r.items);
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
      const r = await gradeSpotAnswer({ itemId: item.id, optionId, ms, timeZone: timeZone() });
      setPending(false);
      if ("error" in r) {
        // A typed answer that isn't a number: say so and let them try again, without losing the drill.
        if (item.kind === "apply" && item.input === "number") return setInputError(r.error);
        return setError(r.error);
      }
      setInputError(null);
      const a = { item, chosen: optionId, ms, result: r };
      setCurrent(a);
      setAnswers((xs) => [...xs, a]);
      // A miss comes back once, a few items later, as a fresh example.
      const again = r.retry;
      if (again && againIds.current.size < MAX_AGAIN && !againIds.current.has(again.id)) {
        againIds.current.add(again.id);
        setItems((xs) => (xs && !xs.some((x) => x.id === again.id) ? [...xs.slice(0, i + 1 + AGAIN_AFTER), again, ...xs.slice(i + 1 + AGAIN_AFTER)] : xs));
      }
    },
    [item, current, pending, i],
  );

  const next = useCallback(() => {
    setFollowChosen(null);
    setTyped("");
    setInputError(null);
    setCurrent(null);
    setI((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!current) return;
    if (current.result.grade.kind === "compare" && !followChosen) firstFollow.current?.focus();
    else nextBtn.current?.focus();
  }, [current, followChosen]);

  // Keys 1 to 4 also answer a pair's follow-up question.
  useEffect(() => {
    const g = current?.result.grade;
    if (!g || g.kind !== "compare" || followChosen) return;
    const follow = g.followUp;
    function onKey(e: KeyboardEvent) {
      const n = Number(e.key);
      if (n >= 1 && n <= follow.options.length && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setFollowChosen(follow.options[n - 1].id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, followChosen]);

  // Keys 1 to 4 pick an option, so fast answers aren't slowed by the mouse.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!item || current || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const n = Number(e.key);
      if (n >= 1 && n <= item.options.length) {
        e.preventDefault();
        pick(item.options[n - 1].id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, current, pick]);

  // Remember today's tally on this device once a round ends.
  useEffect(() => {
    if (!done || !items || recorded.current === items) return;
    recorded.current = items;
    const right = answers.filter((a) => a.result.grade.correct).length;
    const quick = answers.filter((a) => a.result.grade.kind === "spot" && a.result.grade.correct && a.ms <= a.result.grade.limitMs).length;
    const prev = readSaved(day);
    const s = { right: (prev?.right ?? 0) + right, total: (prev?.total ?? 0) + answers.length, quick: (prev?.quick ?? 0) + quick, rounds: (prev?.rounds ?? 0) + 1 };
    writeSaved(day, s);
    setSaved(s);
  }, [done, items, answers, day, quickMs]);

  if (error)
    return (
      <div className="space-y-3">
        <p className="feedback feedback-warn">{error}</p>
        <button type="button" className="btn-ghost" onClick={() => setError(null)}>
          Back
        </button>
      </div>
    );

  if (!items) {
    return (
      <div className="space-y-4 border-t border-[var(--fg)] pt-5">
        <ul className="list-disc space-y-1 pl-5 text-[var(--muted)]">
          <li>20 quick examples, from everyday life and from sections you have read, chosen for what you need most today.</li>
          <li>Don&rsquo;t solve anything. Just name the big pattern underneath, or say whether two examples share one.</li>
          <li>Go with your first instinct. A fast right answer counts as automatic: about {quickMs / 1000} seconds for a short example, a little longer for long ones.</li>
          <li>Keys 1 to 4 pick an answer; Enter moves on.</li>
        </ul>
        {late && (
          <p className="feedback feedback-warn text-sm">
            It&rsquo;s late. Sleep is part of revision: what you practised today settles in overnight. One short round at most, then bed. It still counts for today.
          </p>
        )}
        {saved && (
          <p className="text-sm">
            Today so far: {saved.right} of {saved.total} right, {saved.quick} automatic, over {saved.rounds} round{saved.rounds === 1 ? "" : "s"}.
          </p>
        )}
        <button type="button" className="btn" onClick={start} disabled={starting}>
          {starting ? "Choosing today's examples…" : saved ? "Another round" : "Start today's drill"}
        </button>
      </div>
    );
  }

  if (done) return <Results answers={answers} quickMs={quickMs} stored={stored} onAgain={start} starting={starting} />;

  const r = current?.result;
  const g = r?.grade;
  const it = item!;
  return (
    <div className="space-y-4 border-t border-[var(--fg)] pt-5">
      <p className="tb-label flex justify-between gap-2">
        <span>{againIds.current.has(it.id) ? `Another look · ${it.source}` : it.guess ? `New pattern · guess first · ${it.source}` : it.source}</span>
        <span className="tabular-nums">
          {i + 1} of {items.length}
        </span>
      </p>
      {it.kind === "compare" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[it.prompt, it.promptB!].map((text, k) => (
            <div key={k} className="border-l-2 border-[var(--rule)] pl-3">
              <p className="tb-label">{k === 0 ? "First" : "Second"}</p>
              <MathText as="div" text={text} className="mt-1 font-serif text-lg leading-relaxed" />
            </div>
          ))}
        </div>
      ) : it.figure ? (
        <figure className="border-y border-[var(--rule)] py-3">
          {/* Built on the server from numbers and fixed labels only. */}
          <div className="text-[var(--fg)]" dangerouslySetInnerHTML={{ __html: it.figure }} />
          <figcaption className="mt-1 text-sm text-[var(--muted)]">{it.prompt}</figcaption>
        </figure>
      ) : (
        <MathText as="div" text={it.prompt} className="min-h-[4.5rem] font-serif text-xl leading-relaxed" />
      )}
      <p className="text-sm text-[var(--muted)]">
        {it.kind === "compare" ? "Is the pattern underneath the same?" : it.figure ? "Which big pattern does this picture show?" : it.kind === "apply" ? (it.input === "number" ? "Work it out and type your answer." : "Pick the best answer.") : "Which big pattern is this?"}
      </p>
      {it.kind === "apply" && it.input === "number" ? (
        <form
          className="flex flex-wrap items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) pick(typed.trim());
          }}
        >
          <input
            value={current ? current.chosen : typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={!!current || pending}
            inputMode="decimal"
            autoComplete="off"
            aria-label="Your answer"
            placeholder="e.g. 12, 2.5 or 5/12"
            className={`field w-48 font-mono text-lg ${g ? (g.correct ? "border-[var(--solid)]" : "border-[var(--mis)]") : ""}`}
            autoFocus
          />
          {!current && (
            <button type="submit" className="btn" disabled={pending || !typed.trim()}>
              Check
            </button>
          )}
          {inputError && <p className="w-full text-sm text-[var(--mis)]">{inputError}</p>}
        </form>
      ) : (
      <div className="grid gap-2 sm:grid-cols-2">
        {it.options.map((o, k) => {
          const right = g && (g.kind === "spot" ? o.id === g.answer.id : g.kind === "apply" ? o.name === g.show : (o.id === "same") === g.same);
          const state = !g ? "" : right ? "opt-right" : o.id === current!.chosen ? "opt-wrong" : "opt-dim";
          return (
            <button key={o.id} type="button" disabled={!!current || pending} onClick={() => pick(o.id)} className={`option ${state}`}>
              <span className="mr-2 text-sm tabular-nums text-[var(--muted)]">{k + 1}</span>
              {o.name}
            </button>
          );
        })}
      </div>
      )}
      {g && (
        <div className={`feedback ${g.correct ? "feedback-ok" : "feedback-bad"}`}>
          {g.kind === "apply" ? (
            <>
              <p className="font-semibold">
                {g.correct ? "Right" : "Not quite"}: {g.show}
              </p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm">
                {g.steps.map((st, k) => (
                  <li key={k}>{st}</li>
                ))}
              </ol>
              <p className="mt-2 text-sm">
                <span className="font-semibold">The pattern underneath: {g.answer.name}.</span> {g.answer.idea}
              </p>
            </>
          ) : g.kind === "spot" ? (
            <>
              <p className="font-semibold">
                {g.correct ? "Yes" : "Not quite"}: {g.answer.name} <span className="font-normal text-[var(--muted)]">· {secs(current!.ms)}</span>
              </p>
              <p className="text-sm">{g.answer.idea}</p>
              {!g.correct && g.whyNot && <p className="mt-1 text-sm">{g.whyNot}</p>}
              {!g.correct && <p className="mt-1 text-sm">Spot it: {g.answer.spot}</p>}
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
            </>
          ) : (
            <>
              <p className="font-semibold">
                {g.correct ? "Yes" : "Not quite"}: {g.same ? "the same pattern underneath." : "different patterns underneath."}{" "}
                <span className="font-normal text-[var(--muted)]">· {secs(current!.ms)}</span>
              </p>
              {!followChosen ? (
                <div className="mt-2">
                  <p className="text-sm font-medium">{g.followUp.question}</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {g.followUp.options.map((o, k) => (
                      <button key={o.id} type="button" className="option bg-[var(--bg)]" onClick={() => setFollowChosen(o.id)} ref={k === 0 ? firstFollow : undefined}>
                        <span className="mr-2 text-sm tabular-nums text-[var(--muted)]">{k + 1}</span>
                        {o.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <p className="mt-2 text-sm">
                    {followChosen === g.followUp.answerId ? "Right" : "Not quite"}: {g.same ? `both are ${g.a.name}.` : `the first is ${g.a.name}, the second ${g.b.name}.`}
                  </p>
                  <p className="text-sm">{g.why}</p>
                </>
              )}
            </>
          )}
          <Updates updates={r!.updates} />
        </div>
      )}
      {current && (current.result.grade.kind !== "compare" || followChosen) && (
        <button ref={nextBtn} type="button" className="btn" onClick={next}>
          {i + 1 < items.length ? "Next" : "See results"}
        </button>
      )}
      <div className="h-1 w-full bg-[var(--border)]" role="progressbar" aria-label="Drill progress" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={answers.length}>
        <div className="h-1 bg-[var(--fg)] transition-[width]" style={{ width: `${(answers.length / items.length) * 100}%` }} />
      </div>
    </div>
  );
}

/** What the answer did to the student's patterns, in plain words. */
function Updates({ updates }: { updates: PatternUpdate[] }) {
  if (!updates.length) return null;
  return (
    <ul className="mt-2 space-y-0.5 border-t border-[color-mix(in_srgb,currentColor_20%,transparent)] pt-2 text-sm">
      {updates.map((u) => (
        <li key={u.pattern}>
          <span className="font-semibold">{u.name}:</span> {u.message}
        </li>
      ))}
    </ul>
  );
}

function Results({ answers, quickMs, stored, onAgain, starting }: { answers: Answer[]; quickMs: number; stored: boolean; onAgain: () => void; starting: boolean }) {
  const right = answers.filter((a) => a.result.grade.correct);
  const spots = answers.filter((a) => a.result.grade.kind === "spot");
  const problems = answers.filter((a) => a.result.grade.kind === "apply");
  const limit = (a: Answer) => (a.result.grade.kind === "spot" ? a.result.grade.limitMs : quickMs);
  const quick = spots.filter((a) => a.result.grade.correct && a.ms <= limit(a));
  const xp = answers.reduce((k, a) => k + a.result.xpGained, 0);
  const updates = answers.flatMap((a) => a.result.updates);
  const nowAutomatic = [...new Map(updates.filter((u) => u.to === "SOLID" && u.from !== "SOLID").map((u) => [u.pattern, u])).values()];
  const cleared = [...new Map(updates.filter((u) => u.from === "MISCONCEPTION" && u.to !== "MISCONCEPTION").map((u) => [u.pattern, u])).values()];
  const lastByPattern = new Map(updates.map((u) => [u.pattern, u]));
  const mixedUp = [...lastByPattern.values()].filter((u) => u.to === "MISCONCEPTION");

  const missed = new Map<string, Answer>();
  for (const a of answers) if (!a.result.grade.correct && !missed.has(leadOf(a).id)) missed.set(leadOf(a).id, a);
  const slow = new Map<string, Answer>();
  for (const a of spots) if (a.result.grade.correct && a.ms > limit(a) && !missed.has(leadOf(a).id) && !slow.has(leadOf(a).id)) slow.set(leadOf(a).id, a);

  return (
    <div className="space-y-6 border-t border-[var(--fg)] pt-5">
      <div>
        <p className="font-serif text-3xl font-semibold">
          {right.length} of {answers.length} right
        </p>
        <p className="mt-1 text-[var(--muted)]">
          {quick.length} of {spots.length} named automatically (right and fast) · typical time {secs(median(answers.map((a) => a.ms)))}
          {problems.length > 0 && ` · ${problems.filter((a) => a.result.grade.correct).length} of ${problems.length} problems solved`}
          {xp > 0 && ` · +${xp} XP`}
        </p>
        {!stored && <p className="mt-2 text-sm text-[var(--muted)]">Pattern progress isn&rsquo;t being saved on this site yet, so the drill can&rsquo;t adapt to you between days.</p>}
      </div>

      {(nowAutomatic.length > 0 || cleared.length > 0) && (
        <section>
          <h2 className="tb-label">New today</h2>
          <ul className="mt-2 space-y-1">
            {nowAutomatic.map((u) => (
              <li key={u.pattern}>
                <span className="font-semibold">{u.name}</span> is automatic now.
              </li>
            ))}
            {cleared.map((u) => (
              <li key={u.pattern}>
                <span className="font-semibold">{u.name}</span>: mix-up cleared.
              </li>
            ))}
          </ul>
        </section>
      )}

      {mixedUp.length > 0 && (
        <section>
          <h2 className="tb-label">Mixed up</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {mixedUp.map((u) => (
              <li key={u.pattern}>
                <Link href={`/patterns#${u.pattern}`} className="font-semibold hover:text-[var(--accent)]">
                  {u.name}
                </Link>{" "}
                <span className="text-[var(--muted)]">{u.message}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {missed.size > 0 && (
        <section>
          <h2 className="tb-label">Missed: look at these again</h2>
          <ul className="mt-2 divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {[...missed.values()].map((a) => {
              const p = leadOf(a);
              return (
                <li key={p.id} className="py-3">
                  <Link href={`/patterns#${p.id}`} className="font-semibold hover:text-[var(--accent)]">
                    {p.name}
                  </Link>
                  <p className="text-sm text-[var(--muted)]">Spot it: {p.spot}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {slow.size > 0 && (
        <section>
          <h2 className="tb-label">Right, but not automatic yet</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">{[...slow.values()].map((a) => `${leadOf(a).name} (${secs(a.ms)})`).join(" · ")}</p>
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={onAgain} disabled={starting}>
          {starting ? "Choosing…" : "Another round"}
        </button>
        <Link href="/patterns/me" className="btn-ghost">
          Your patterns
        </Link>
        <Link href="/patterns/wild" className="btn-ghost">
          Find one in real life
        </Link>
      </div>
    </div>
  );
}
