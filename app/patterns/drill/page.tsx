import Link from "next/link";
import { requireOrg } from "@/lib/auth/context";
import { QUICK_MS } from "@/lib/patterns/drill";
import { SpotDrill } from "./SpotDrill";

export const metadata = { title: "Spot the pattern" };

export default async function SpotDrillPage() {
  await requireOrg();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="tb-label">
          <Link href="/patterns" className="hover:text-[var(--fg)]">Patterns</Link> · Daily drill
        </p>
        <h1 className="mt-2 font-serif text-[2.4rem] leading-tight font-semibold">Spot the pattern</h1>
        <p className="mt-2 font-serif text-lg text-[var(--muted)]">
          Five minutes a day. Lots of quick examples, mixed across subjects, until the big patterns jump out at you without thinking.
        </p>
      </div>
      <SpotDrill quickMs={QUICK_MS} />
    </div>
  );
}
