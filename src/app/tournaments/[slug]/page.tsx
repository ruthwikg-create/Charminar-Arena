import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar, Lock, MapPin, ShieldCheck, Trophy, Users } from "lucide-react";
import { getTournamentBySlug } from "@/lib/data";
import { getRegistrationEligibility, DEFAULT_PLACEMENT_POINTS } from "@/lib/scoring";
import { formatIST } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/arch-frame";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { SampleBanner } from "@/components/ui/sample-banner";

export const dynamic = "force-dynamic";

export default async function TournamentDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { tournament, matches, participants, meta } = await getTournamentBySlug(slug);
  if (!tournament) notFound();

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

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-12 sm:px-6">
      <SampleBanner show={meta.isSampleMode} />

      {/* Header Banner */}
      <div className="chamfer overflow-hidden border brass-hairline bg-night-elevated/92">
        <div className="relative h-56 sm:h-72 w-full">
          <img
            src={tournament.banner_url || "/gallery/arch-night.svg"}
            alt={tournament.title}
            className="h-full w-full object-cover opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-night via-night/60 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-night"
                style={{ backgroundColor: tournament.game?.accent_color ?? "#C59B45" }}
              >
                {tournament.game?.name ?? "Esports"}
              </span>
              <span className="border border-ivory/30 bg-night/80 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ivory">
                {tournament.mode} · {tournament.format.replaceAll("_", " ")}
              </span>
              <StatusBadge status={tournament.status} />
            </div>
            <h1 className="font-display text-2xl sm:text-4xl text-ivory">{tournament.title}</h1>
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
              <div className="text-ivory font-semibold">
                {tournament.slots_left ?? tournament.max_slots} / {tournament.max_slots}
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            {eligibility.canRegister ? (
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

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Main content column */}
        <div className="lg:col-span-2 space-y-8">
          <section className="chamfer-sm border brass-hairline bg-night-elevated/90 p-6 space-y-3">
            <h2 className="font-display text-xl text-ivory">Overview</h2>
            <p className="text-ivory-muted text-sm sm:text-base leading-relaxed">
              {tournament.description}
            </p>
          </section>

          <section className="chamfer-sm border brass-hairline bg-night-elevated/90 p-6 space-y-3">
            <h2 className="font-display text-xl text-ivory">Rules & Fair Play</h2>
            <SafeMarkdown text={tournament.rules_md || "Standard Hyderabad Arena rules apply."} />
          </section>

          <section className="chamfer-sm border brass-hairline bg-night-elevated/90 p-6 space-y-3">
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

          <section className="chamfer-sm border brass-hairline bg-night-elevated/90 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl text-ivory">Schedule & Matches</h2>
              {tournament.format === "single_elimination" ? (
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
              <div className="divide-y divide-white/10">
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
        </div>

        {/* Sidebar column */}
        <aside className="space-y-6">
          <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 space-y-4">
            <h2 className="font-display text-lg text-ivory">Prizes</h2>
            <div className="divide-y divide-white/10 text-sm">
              {(tournament.prize_breakdown ?? []).map((p, idx) => (
                <div key={idx} className="flex items-center justify-between py-2">
                  <span className="text-brass font-semibold">{p.place}</span>
                  <span className="text-ivory">{p.reward}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 space-y-3">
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
                    className="flex items-center justify-between border border-white/10 bg-night/70 px-3 py-1.5"
                  >
                    <span className="text-ivory-muted">#{place}</span>
                    <span className="font-semibold text-ivory">{pts} pts</span>
                  </div>
                ))}
            </div>
          </div>

          <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 space-y-3">
            <h2 className="font-display text-lg text-ivory">
              Registered Lineups ({participants.length})
            </h2>
            {participants.length === 0 ? (
              <p className="text-xs text-ivory-muted">Be the first squad to lock a slot.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {participants.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between border-b border-white/5 pb-2 last:border-b-0"
                  >
                    <span className="text-ivory">{p.team_name}</span>
                    <StatusBadge status={p.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
