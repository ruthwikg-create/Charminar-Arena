import { Suspense } from "react";
import Link from "next/link";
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
  const hasFilters = Boolean(sp.game || sp.mode || sp.status || sp.q);
  const [gamesRes, tournamentsRes] = await Promise.all([
    getGames(),
    getTournaments({
      game: sp.game,
      mode: sp.mode,
      status: sp.status,
      q: sp.q,
    }),
  ]);
  const selectedGame = sp.game
    ? gamesRes.data.find((g) => g.slug === sp.game) ?? null
    : null;
  const fallbackRes =
    tournamentsRes.data.length === 0 && hasFilters ? await getTournaments() : null;
  const fallbackTournaments = fallbackRes?.data ?? [];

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
          <div className="space-y-8">
            <div className="chamfer border brass-hairline bg-night-elevated/80 p-10 text-center space-y-3">
              <h3 className="font-display text-xl text-ivory">
                {selectedGame
                  ? `No active ${selectedGame.name} tournaments right now`
                  : "No matching tournaments"}
              </h3>
              <p className="text-sm text-ivory-muted">
                {fallbackTournaments.length > 0
                  ? "Browse the active tournaments below or reset filters to view every open bracket."
                  : "Adjust your search query or clear the filters to see every scheduled bracket."}
              </p>
              {hasFilters ? (
                <div className="pt-1">
                  <Link
                    href="/tournaments"
                    className="inline-flex h-10 items-center justify-center rounded-[2px] border border-line-strong bg-brand px-5 font-display text-xs font-bold uppercase tracking-[0.1em] text-brand-ink transition-opacity hover:opacity-90"
                  >
                    Show All Active Tournaments
                  </Link>
                </div>
              ) : null}
            </div>

            {fallbackTournaments.length > 0 ? (
              <section className="space-y-4">
                <h2 className="font-display text-lg uppercase text-fg border-b border-line pb-2">
                  All Active Tournaments ({fallbackTournaments.length})
                </h2>
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {fallbackTournaments.map((t) => (
                    <TournamentCard key={t.id} tournament={t} />
                  ))}
                </div>
              </section>
            ) : null}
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
