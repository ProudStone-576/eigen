import Link from "next/link";
import { PATTERNS } from "@/lib/patterns/catalogue";
import { sectionsWith } from "@/lib/patterns/drill";

export const metadata = { title: "Patterns" };

/** The big patterns that run through the whole course, and where each one lives. */
export default function PatternsPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-serif text-4xl font-semibold">The big patterns</h1>
      <p className="mt-2 text-[var(--muted)]">
        The same {PATTERNS.length} ideas turn up again and again, in algebra, statistics and machine learning, and in everyday life. Learn to spot them and new topics stop looking new.
      </p>
      <p className="mt-4">
        <Link href="/patterns/drill" className="btn">Daily drill: spot the pattern</Link>
      </p>
      <ol className="mt-8 border-t border-[var(--fg)]">
        {PATTERNS.map((p) => {
          const where = sectionsWith(p.id);
          const main = where.filter((s) => s.main);
          const also = where.filter((s) => !s.main);
          return (
            <li key={p.id} id={p.id} className="scroll-mt-20 border-b border-[var(--border)] py-5">
              <h2 className="font-serif text-2xl font-semibold">{p.name}</h2>
              <p className="mt-1">{p.idea}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                <span className="font-semibold">Spot it:</span> {p.spot}
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                <span className="font-semibold">For example:</span> {p.examples[0]}
              </p>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-[var(--muted)] hover:text-[var(--fg)]">
                  In {where.length} section{where.length === 1 ? "" : "s"}
                </summary>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {[...main, ...also].map((s) => (
                    <li key={s.id}>
                      <Link href={`/learn/${s.id}`} className={`hover:text-[var(--accent)] ${s.main ? "" : "text-[var(--muted)]"}`}>
                        <span className="tabular-nums">{s.number}</span> {s.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
