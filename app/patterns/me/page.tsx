import Link from "next/link";
import { requireOrg } from "@/lib/auth/context";
import { loadProgress } from "@/lib/learning/progress";
import { PATTERNS, patternById } from "@/lib/patterns/catalogue";
import { availableSubjects } from "@/lib/patterns/drill";
import { patternStats, STATUS_ORDER, transferResults } from "@/lib/patterns/report";
import { FRESH_PATTERN, isPatternDue, PATTERN_STATUS_WORD, subjectsIn, subjectsNeeded } from "@/lib/patterns/rules";
import { getExamDate, loadPatternReport } from "@/lib/patterns/store";
import { ExamDateForm } from "./ExamDateForm";
import { tutorEnabled } from "@/lib/tutor";

export const metadata = { title: "Your patterns" };

const secs = (ms: number | null) => (ms === null ? "–" : `${(ms / 1000).toFixed(1)} s`);
const date = (d: Date) => d.toISOString().slice(0, 10);
const VERDICT: Record<string, string> = { fits: "Fits", partly: "Partly", no: "Doesn't fit", unchecked: "Not checked" };

export default async function PatternProgressPage() {
  const ctx = await requireOrg();
  const userId = ctx.user.id;
  const [progress, report, examDate] = await Promise.all([loadProgress(userId), loadPatternReport(userId), getExamDate(userId)]);
  const opened = [...progress.entries()].filter(([, p]) => p.status !== "UNKNOWN").map(([id]) => id);
  const realLife = tutorEnabled();
  const now = new Date();
  const state = (id: string) => report.map.get(id) ?? FRESH_PATTERN;
  const stats = patternStats(report.attempts);
  const tests = transferResults(report.attempts);

  const counts = Object.fromEntries(STATUS_ORDER.map((s) => [s, PATTERNS.filter((p) => state(p.id).status === s).length]));
  const due = PATTERNS.filter((p) => isPatternDue(state(p.id), now));
  const mixups = PATTERNS.filter((p) => state(p.id).status === "MISCONCEPTION");
  const rows = [...PATTERNS].sort((a, b) => STATUS_ORDER.indexOf(state(a.id).status) - STATUS_ORDER.indexOf(state(b.id).status) || a.name.localeCompare(b.name));

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header>
        <p className="tb-label">
          <Link href="/patterns" className="hover:text-[var(--fg)]">Patterns</Link> · Progress
        </p>
        <h1 className="mt-2 font-serif text-[2.4rem] leading-tight font-semibold">Your patterns</h1>
        <p className="mt-2 font-serif text-lg text-[var(--muted)]">
          A pattern is automatic once you name it right, in under five seconds, on three different examples from three different subjects (or every subject you have reached, if fewer). Then it comes back for review at growing gaps, so it stays automatic.
        </p>
        {!report.stored && <p className="mt-3 text-sm text-[var(--muted)]">Pattern progress isn&rsquo;t being saved on this site yet. The drill still works; it just can&rsquo;t remember you between days.</p>}
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2 border-y border-[var(--rule)] py-4 sm:grid-cols-5">
          {(["SOLID", "LANDED", "EDGE", "MISCONCEPTION", "UNKNOWN"] as const).map((s) => (
            <div key={s}>
              <dt className="tb-label">{PATTERN_STATUS_WORD[s]}</dt>
              <dd className="font-serif text-2xl tabular-nums">{counts[s]}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href="/patterns/drill" className="btn">
            {due.length ? `Daily drill · ${due.length} due for review` : "Daily drill"}
          </Link>
          <Link href="/patterns/wild" className="btn-ghost">Find one in real life</Link>
          <Link href="/patterns/test" className="btn-ghost">Monthly test</Link>
        </div>
      </header>

      {report.stored && (
        <section>
          <h2 className="font-serif text-xl font-semibold">Your exam</h2>
          <div className="mt-2">
            <ExamDateForm initial={examDate ? examDate.toISOString().slice(0, 10) : null} />
          </div>
        </section>
      )}

      {mixups.length > 0 && (
        <section>
          <h2 className="font-serif text-xl font-semibold">Mixed up</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">You picked the same wrong pattern twice for these. The drill puts them side by side with the one you took them for until you can tell them apart.</p>
          <table className="ledger mt-3">
            <tbody>
              {mixups.map((p) => {
                const other = patternById.get(state(p.id).confusedWith ?? "");
                return (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/patterns#${p.id}`} className="font-medium hover:text-[var(--accent)]">{p.name}</Link>
                      <span className="text-[var(--muted)]"> taken for </span>
                      {other ? <Link href={`/patterns#${other.id}`} className="font-medium hover:text-[var(--accent)]">{other.name}</Link> : "another pattern"}
                    </td>
                    <td className="text-sm text-[var(--muted)]">{p.spot}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold">Monthly test</h2>
          <Link href="/patterns/test" className="link-more">This month</Link>
        </div>
        <p className="mt-1 text-sm text-[var(--muted)]">Twenty situations you have never practised on, once a month. The honest check that spotting patterns carries over to new places.</p>
        {tests.length === 0 ? (
          <p className="mt-3 text-[var(--muted)]">Not taken yet.</p>
        ) : (
          <table className="ledger mt-3">
            <thead>
              <tr>
                <th>Taken</th>
                <th className="num">Right</th>
                <th className="num">Automatic</th>
                <th className="num">Typical time</th>
                <th className="num">Problems</th>
              </tr>
            </thead>
            <tbody>
              {tests.map((t, k) => {
                const prev = tests[k - 1];
                const change = prev ? t.automatic - prev.automatic : 0;
                return (
                  <tr key={t.seed}>
                    <td>{date(t.at)}</td>
                    <td className="num">
                      {t.right}/{t.total}
                    </td>
                    <td className="num">
                      {t.automatic}
                      {prev && change !== 0 && <span className="text-[var(--muted)]"> ({change > 0 ? "+" : ""}{change})</span>}
                    </td>
                    <td className="num">{secs(t.typicalMs)}</td>
                    <td className="num">{t.problemsTotal ? `${t.problemsRight}/${t.problemsTotal}` : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2 className="font-serif text-xl font-semibold">Every pattern</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Right and typical time cover the last 90 days of drills. Subjects counts where you have named it fast since your last miss.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="ledger min-w-[640px]">
            <thead>
              <tr>
                <th>Pattern</th>
                <th>Status</th>
                <th className="num">Right</th>
                <th className="num">Typical time</th>
                <th className="num">Fast in</th>
                <th>Next review</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const s = state(p.id);
                const st = stats.get(p.id);
                const need = subjectsNeeded(availableSubjects(p.id, opened, realLife));
                const subjects = subjectsIn(s.automaticIn).length;
                return (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/patterns#${p.id}`} className="font-medium hover:text-[var(--accent)]">{p.name}</Link>
                    </td>
                    <td className={s.status === "MISCONCEPTION" ? "text-[var(--mis)]" : s.status === "SOLID" ? "font-medium" : "text-[var(--muted)]"}>
                      {PATTERN_STATUS_WORD[s.status]}
                    </td>
                    <td className="num">{st ? `${st.right}/${st.answered}` : "–"}</td>
                    <td className="num">{secs(st?.typicalMs ?? null)}</td>
                    <td className="num">{s.status === "SOLID" ? "✓" : s.status === "UNKNOWN" ? "–" : `${Math.min(subjects, need)}/${need} subjects`}</td>
                    <td className="text-sm">{s.status !== "SOLID" || !s.dueAt ? "–" : isPatternDue(s, now) ? <span className="font-medium">Due now</span> : date(s.dueAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold">Found in real life</h2>
          <Link href="/patterns/wild" className="link-more">Add one</Link>
        </div>
        {report.notes.length === 0 ? (
          <p className="mt-2 text-[var(--muted)]">Nothing yet. Spotting a pattern in your own day is the step that carries it out of the book.</p>
        ) : (
          <table className="ledger mt-3">
            <tbody>
              {report.notes.map((n) => (
                <tr key={n.id}>
                  <td className="w-40 text-sm">
                    <span className="font-medium">{patternById.get(n.patternId)?.name ?? n.patternId}</span>
                    <span className="block text-[var(--muted)]">{n.day}</span>
                  </td>
                  <td>
                    {n.text}
                    {n.feedback && <span className="mt-1 block text-sm text-[var(--muted)]">{n.feedback}</span>}
                  </td>
                  <td className="text-sm">{VERDICT[n.verdict] ?? n.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
