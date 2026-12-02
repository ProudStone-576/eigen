import Link from "next/link";
import { requireOrg } from "@/lib/auth/context";
import { QUICK_MS, TRANSFER_APPLY, TRANSFER_SIZE } from "@/lib/patterns/drill";
import { PatternTest } from "./PatternTest";

export const metadata = { title: "Monthly pattern test" };

export default async function PatternTestPage() {
  await requireOrg();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="tb-label">
          <Link href="/patterns" className="hover:text-[var(--fg)]">Patterns</Link> · Monthly test
        </p>
        <h1 className="mt-2 font-serif text-[2.4rem] leading-tight font-semibold">Monthly pattern test</h1>
        <p className="mt-2 font-serif text-lg text-[var(--muted)]">
          {TRANSFER_SIZE} situations you have never seen in the drill, then {TRANSFER_APPLY} problems that don&rsquo;t say which pattern they need. It measures whether spotting patterns carries over to new places, so there is no feedback until the end, and it counts once a month.
        </p>
      </div>
      <PatternTest quickMs={QUICK_MS} />
    </div>
  );
}
