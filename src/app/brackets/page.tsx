import Link from "next/link";
import { getMatches, getTournaments } from "@/lib/data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";
import { BracketViewer } from "@/components/brackets/bracket-viewer";

export const metadata = { title: "Brackets" };
export const dynamic = "force-dynamic";

export default async function BracketsPage({
  searchParams,
}: {
  searchParams: Promise<{ tournament?: string }>;
}) {
  const sp = await searchParams;
  const tournamentsRes = await getTournaments();
  const bracketTournaments = tournamentsRes.data.filter(
    (t) => t.format === "single_elimination" || t.format === "hybrid",
  );
  const selectedId =
    sp.tournament ?? bracketTournaments[0]?.id ?? tournamentsRes.data[0]?.id;
  const matchesRes = await getMatches(selectedId);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Head-to-Head Elimination"
        title="Brackets"
        description="Follow single-elimination rounds, map scores, and advancing winners."
      />
      <SampleBanner show={matchesRes.meta.isSampleMode} />

      <div className="flex flex-wrap gap-2">
        {(bracketTournaments.length > 0 ? bracketTournaments : tournamentsRes.data).map((t) => (
          <Link
            key={t.id}
            href={`/brackets?tournament=${t.id}`}
            className={`border px-3 py-1.5 text-xs ${
              selectedId === t.id
                ? "border-brass bg-brass/20 text-ivory"
                : "border-white/15 text-ivory-muted hover:border-brass"
            }`}
          >
            {t.title}
          </Link>
        ))}
      </div>

      <BracketViewer matches={matchesRes.data} />
    </div>
  );
}
