import { Suspense } from "react";
import { getGames, getTournaments } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { PageBanner } from "@/components/ui/page-banner";
import { TournamentCard } from "@/components/tournaments/tournament-card";
import { TournamentFilters } from "@/components/tournaments/tournament-filters";

export const metadata = { title: "Tournaments" };
export const dynamic = "force-dynamic";

export default async function TournamentsPage({
  searchParams,
}: {
  searchParams: Promise<{ game?: string; mode?: string; status?: string; q?: string }>;
}) {
  const sp = await searchParams;
  await checkPageFeature("tournaments");
  const [gamesRes, tournamentsRes] = await Promise.all([
    getGames(),
    getTournaments({
      game: sp.game,
      mode: sp.mode,
      status: sp.status,
      q: sp.q,
    }),
  ]);

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Active Brackets & Lobbies"
        title="Tournaments"
        description="Filter by title, squad mode, and status. All current events carry free entry (₹0)."
      />
      <div className="arena-container space-y-8 py-10">

      <Suspense fallback={<div className="h-20 border brass-hairline bg-night-elevated/70" />}>
        <TournamentFilters games={gamesRes.data} />
      </Suspense>

      {tournamentsRes.data.length === 0 ? (
        <div className="chamfer border brass-hairline bg-night-elevated/80 p-14 text-center space-y-2">
          <h3 className="font-display text-xl text-ivory">No matching tournaments</h3>
          <p className="text-sm text-ivory-muted">
            Adjust your search query or clear the filters to see every scheduled bracket.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {tournamentsRes.data.map((t) => (
            <TournamentCard key={t.id} tournament={t} />
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
