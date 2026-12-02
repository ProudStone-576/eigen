"use client";

import Link from "next/link";
import { useState } from "react";

type SectionLink = { id: string; number: string; title: string };
export type WhereElseRow = { id: string; name: string; idea: string; known: SectionLink[]; ahead: SectionLink | null; example: string };

/** Each pattern asks "where have you met this?" first; the links appear only once the student has tried to recall. */
export function WhereElseRecall({ rows }: { rows: WhereElseRow[] }) {
  const [shown, setShown] = useState<Set<string>>(new Set());
  return (
    <ul className="mt-4 space-y-6">
      {rows.map((r) => {
        const open = shown.has(r.id);
        return (
          <li key={r.id}>
            <p>
              <Link href={`/patterns#${r.id}`} className="font-semibold hover:text-[var(--accent)]">
                {r.name}
              </Link>
              <span className="text-[var(--muted)]">: {r.idea}</span>
            </p>
            {!open ? (
              <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                <span className="text-[var(--muted)]">{r.known.length ? "Where else have you met this? Think of one." : "Where might this turn up outside this section? Think of one."}</span>
                <button type="button" className="btn-ghost py-1" onClick={() => setShown((s) => new Set(s).add(r.id))} aria-expanded={false}>
                  Show me
                </button>
              </div>
            ) : (
              <div className="mt-1 space-y-1 text-sm">
                {r.known.length > 0 ? (
                  <p>
                    <span className="text-[var(--muted)]">You met it in: </span>
                    {r.known.map((s, k) => (
                      <span key={s.id}>
                        {k > 0 && " · "}
                        <Link href={`/learn/${s.id}`} className="underline underline-offset-2 hover:text-[var(--accent)]">
                          {s.number} {s.title}
                        </Link>
                      </span>
                    ))}
                  </p>
                ) : (
                  <p className="text-[var(--muted)]">Not yet in a section you have read.</p>
                )}
                {r.ahead && (
                  <p>
                    <span className="text-[var(--muted)]">Also in, not read yet: </span>
                    <Link href={`/learn/${r.ahead.id}`} className="text-[var(--muted)] underline underline-offset-2 hover:text-[var(--accent)]">
                      {r.ahead.number} {r.ahead.title}
                    </Link>
                  </p>
                )}
                <p>
                  <span className="text-[var(--muted)]">In life: </span>
                  {r.example}{" "}
                  <Link href={`/patterns/wild?pattern=${r.id}`} className="link-more text-sm">
                    Find your own
                  </Link>
                </p>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
