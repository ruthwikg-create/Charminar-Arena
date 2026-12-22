import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Lock, MapPin, ShieldCheck, Trophy, Users } from "lucide-react";
import { getLeaderboardData, getTournamentBySlug } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { getRegistrationEligibility, DEFAULT_PLACEMENT_POINTS } from "@/lib/scoring";
import { formatIST } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/arch-frame";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { TournamentTabs } from "@/components/tournaments/tournament-tabs";
import { LeaderboardClient } from "@/components/leaderboards/leaderboard-client";
import { resolveArenaArt } from "@/components/ui/arena-art";

export const dynamic = "force-dynamic";

export default async function TournamentDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { features } = await checkPageFeature("tournaments");
  const { tournament, matches, participants } = await getTournamentBySlug(slug);
  if (!tournament) notFound();

  const lbRes = await getLeaderboardData({ tournamentId: tournament.id });

  const eligibility = getRegistrationEligibility({
    status: tournament.status,
    max_slots: tournament.max_slots,
    used_slots: tournament.used_slots ?? 0,
    registration_opens_at: tournament.registration_opens_at,
    registration_closes_at: tournament.registration_closes_at,
    closed_reason: tournament.closed_reason,
  });

  const placementMap =
    tournament.custom_placement_points ??
    tournament.points_rule?.placement_points ??
    DEFAULT_PLACEMENT_POINTS;
  const killMultiplier =
    tournament.custom_kill_points ?? tournament.points_rule?.kill_points ?? 1;

  const overviewNode = (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-6">
        <section className="panel-ds p-6 space-y-3">
          <h2 className="font-display text-xl text-ivory">Overview</h2>
          <p className="text-ivory-muted text-sm sm:text-base leading-relaxed">
            {tournament.description}
          </p>
        </section>

        <section className="panel-ds p-6 space-y-3">
          <h2 className="font-display text-xl text-ivory">Rules & Fair Play</h2>
          <SafeMarkdown text={tournament.rules_md || "Standard Hyderabad Arena rules apply."} />
        </section>

        <section className="panel-ds p-6 space-y-3">
          <h2 className="font-display text-xl text-ivory flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-teal" /> Eligibility
          </h2>
          <SafeMarkdown
            text={
              tournament.eligibility_md ||
              "Free entry. Players under 18 require parent or guardian consent."
            }
          />
        </section>
      </div>

      <aside className="space-y-6">
        <div className="panel-ds p-5 space-y-4">
          <h2 className="font-display text-lg text-ivory">Prizes</h2>
          <div className="divide-y divide-line text-sm">
            {(tournament.prize_breakdown ?? []).map((p, idx) => (
              <div key={idx} className="flex items-center justify-between py-2">
                <span className="text-brass font-semibold">{p.place}</span>
                <span className="text-ivory">{p.reward}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="panel-ds p-5 space-y-3">
          <h2 className="font-display text-lg text-ivory">Points Table</h2>
          <div className="text-xs text-ivory-muted">
            Kill Bonus: <strong className="text-teal-bright">{killMultiplier} pt / kill</strong>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {Object.entries(placementMap)
              .sort((a, b) => Number(a[0]) - Number(b[0]))
              .map(([place, pts]) => (
                <div
                  key={place}
                  className="flex items-center justify-between border border-line bg-surface-elevated px-3 py-1.5"
                >
                  <span className="text-ivory-muted">#{place}</span>
                  <span className="font-semibold text-ivory tabular-nums">{pts} pts</span>
                </div>
              ))}
          </div>
        </div>
      </aside>
    </div>
  );

  const matchesNode = (
    <section className="panel-ds p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl text-ivory">Schedule & Matches</h2>
        {tournament.format === "single_elimination" || tournament.format === "hybrid" ? (
          <Link
            href={`/brackets?tournament=${tournament.id}`}
            className="text-xs font-semibold uppercase tracking-wider text-brass hover:underline"
          >
            Open Bracket →
          </Link>
        ) : null}
      </div>
      {matches.length === 0 ? (
        <p className="text-sm text-ivory-muted">Match schedule will be posted shortly.</p>
      ) : (
        <div className="divide-y divide-line">
          {matches.map((m) => (
            <div
              key={m.id}
              className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-semibold text-ivory">{m.title}</div>
                <div className="text-xs text-ivory-muted">
                  {m.stage} {m.map_name ? `· ${m.map_name}` : ""} · {formatIST(m.starts_at)}
                </div>
              </div>
              <StatusBadge status={m.status} />
            </div>
          ))}
        </div>
      )}
    </section>
  );

  const standingsNode = (
    <LeaderboardClient rows={lbRes.rows} initialTieBreak={lbRes.tieBreakOrder} />
  );

  const teamsNode = (
    <section className="panel-ds p-6 space-y-4">
      <h2 className="font-display text-xl text-ivory">
        Registered Lineups ({participants.length})
      </h2>
      {participants.length === 0 ? (
        <p className="text-sm text-ivory-muted">Be the first squad to lock a slot.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          {participants.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between border brass-hairline bg-night px-4 py-3"
            >
              <span className="text-ivory font-semibold truncate">{p.team_name}</span>
              <StatusBadge status={p.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="arena-container space-y-8 py-12">
      <Link
        href="/tournaments"
        className="text-[11px] font-bold uppercase tracking-[0.2em] text-brass hover:underline"
      >
        ← All Tournaments
      </Link>

      {/* Header Banner */}
      <div className="panel-ds overflow-hidden">
        <div className="relative h-56 sm:h-72 w-full bg-surface-stage">
          <img
            src={resolveArenaArt(tournament.game?.slug, tournament.banner_url)}
            alt={tournament.title}
            className="h-full w-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/65 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-brand px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-ink">
                {tournament.game?.name ?? "Esports"}
              </span>
              <span className="border border-line bg-surface-stage/80 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
                {tournament.mode} · {tournament.format.replaceAll("_", " ")}
              </span>
              <StatusBadge status={tournament.status} />
            </div>
            <h1 className="font-display text-2xl sm:text-4xl text-white">{tournament.title}</h1>
          </div>
        </div>

        <div className="grid gap-4 border-t brass-hairline p-6 sm:grid-cols-2 lg:grid-cols-5 items-center">
          <div className="flex items-center gap-2.5 text-sm">
            <Calendar className="h-4 w-4 text-brass shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-ivory-muted">Starts</div>
              <div className="text-ivory font-medium">{formatIST(tournament.starts_at)}</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <MapPin className="h-4 w-4 text-teal shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-ivory-muted">Venue</div>
              <div className="text-ivory font-medium line-clamp-1">{tournament.venue_area}</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <Trophy className="h-4 w-4 text-brass shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-ivory-muted">Prize Pool</div>
              <div className="text-ivory font-semibold">{tournament.prize_pool_text}</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-sm">
            <Users className="h-4 w-4 text-brass shrink-0" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-ivory-muted">Slots Left</div>
              <div className="text-ivory font-semibold tabular-nums">
                {tournament.slots_left ?? tournament.max_slots} / {tournament.max_slots}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            {!features.registration ? (
              <Button disabled variant="outline" className="w-full">
                <Lock className="h-3.5 w-3.5" /> Registration Paused
              </Button>
            ) : eligibility.canRegister ? (
              <Button asChild variant="primary" className="w-full">
                <Link href={`/register/${tournament.slug}`}>
                  Register ({tournament.entry_fee > 0 ? `₹${tournament.entry_fee}` : "Free"})
                </Link>
              </Button>
            ) : (
              <div className="space-y-1">
                <Button disabled variant="outline" className="w-full">
                  <Lock className="h-3.5 w-3.5" /> Registration Closed
                </Button>
                <p className="text-[11px] text-[#ff97a4]">{eligibility.reason}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <TournamentTabs
        overview={overviewNode}
        matches={matchesNode}
        standings={standingsNode}
        teams={teamsNode}
        matchCount={matches.length}
        teamCount={participants.length}
      />
    </div>
  );
}
