import Link from "next/link";
import { requireOrg } from "@/lib/auth/context";
import { PATTERNS, patternById } from "@/lib/patterns/catalogue";
import { drillSeed, wildPattern } from "@/lib/patterns/drill";
import { loadPatternProgress, recentNotes } from "@/lib/patterns/store";
import { WILD_MAX } from "@/lib/patterns/wild";
import { tutorEnabled } from "@/lib/tutor";
import { WildForm } from "./WildForm";

export const metadata = { title: "Find it in real life" };

const VERDICT: Record<string, string> = { fits: "Fits", partly: "Partly", no: "Doesn't fit", unchecked: "Not checked" };

export default async function WildPage({ searchParams }: { searchParams: Promise<{ pattern?: string }> }) {
  const ctx = await requireOrg();
  const asked = (await searchParams).pattern;
  const [{ map, stored }, notes] = await Promise.all([loadPatternProgress(ctx.user.id), recentNotes(ctx.user.id)]);
  const today = new Date().toISOString().slice(0, 10);
  const id = asked && patternById.has(asked) ? asked : wildPattern(drillSeed(ctx.user.id, today, 0), map);
  const p = patternById.get(id)!;
  const checking = tutorEnabled();

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <p className="tb-label">
          <Link href="/patterns" className="hover:text-[var(--fg)]">Patterns</Link> · Find it in real life
        </p>
        <h1 className="mt-2 font-serif text-[2.4rem] leading-tight font-semibold">Find it in real life</h1>
        <p className="mt-2 font-serif text-lg text-[var(--muted)]">
          Spot one pattern in your own day and write it down in a sentence or two. Finding it yourself, outside the book, is what makes it stick.
        </p>
      </div>

      <section className="border-t border-[var(--fg)] pt-5">
        <p className="tb-label">{asked ? "Your choice" : "Today's pattern"}</p>
        <h2 className="mt-1 font-serif text-3xl font-semibold">{p.name}</h2>
        <p className="mt-2">{p.idea}</p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          <span className="font-semibold">Spot it:</span> {p.spot}
        </p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          <span className="font-semibold">Like:</span> {p.examples[1]}
        </p>
        <form method="get" className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="pattern" className="text-[var(--muted)]">Or pick another</label>
          <select id="pattern" name="pattern" defaultValue={id} className="field max-w-full py-1">
            {[...PATTERNS].sort((a, b) => a.name.localeCompare(b.name)).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-ghost py-1">Switch</button>
        </form>
      </section>

      {stored ? (
        <WildForm patternId={p.id} patternName={p.name} max={WILD_MAX} checking={checking} spot={p.spot} />
      ) : (
        <p className="text-[var(--muted)]">Real-life examples can&rsquo;t be saved on this site yet.</p>
      )}

      {notes && notes.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold">Your recent finds</h2>
            <Link href="/patterns/me" className="link-more">All</Link>
          </div>
          <table className="ledger mt-3">
            <tbody>
              {notes.map((n) => (
                <tr key={n.id}>
                  <td className="w-36 text-sm font-medium">{patternById.get(n.patternId)?.name ?? n.patternId}</td>
                  <td>
                    {n.text}
                    {n.feedback && <span className="mt-1 block text-sm text-[var(--muted)]">{n.feedback}</span>}
                  </td>
                  <td className="text-sm">{VERDICT[n.verdict] ?? n.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
