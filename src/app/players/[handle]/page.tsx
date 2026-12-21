import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Shield } from "lucide-react";
import { getGames, getPublicPlayerByHandle } from "@/lib/data";
import { getSessionActor } from "@/lib/auth";
import { SampleBanner } from "@/components/ui/sample-banner";
import { EditProfileButton } from "@/components/players/edit-profile-modal";

export const dynamic = "force-dynamic";

export default async function PlayerProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const [{ player, teams, meta }, gamesRes, actor] = await Promise.all([
    getPublicPlayerByHandle(handle),
    getGames(),
    getSessionActor(),
  ]);
  if (!player) notFound();

  const game = gamesRes.data.find((g) => g.id === player.primary_game_id);
  const accent = game?.accent_color ?? "#C59B45";
  const isOwner = Boolean(actor?.playerId && actor.playerId === player.id);

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-6 py-12 sm:px-10">
      <Link
        href="/players"
        className="text-[11px] font-bold uppercase tracking-[0.2em] text-brass hover:underline"
      >
        ← All Players
      </Link>
      <SampleBanner show={meta.isSampleMode} />

      {/* Official Esports Player Header Card */}
      <div className="border brass-hairline bg-night-elevated grid md:grid-cols-12 overflow-hidden">
        <div className="md:col-span-4 relative min-h-[280px] bg-night border-b md:border-b-0 md:border-r brass-hairline flex items-center justify-center">
          {player.avatar_url ? (
            <img
              src={player.avatar_url}
              alt={player.display_name}
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center editorial-grid-lines"
              style={{
                background: `radial-gradient(circle at 50% 45%, ${accent}2a, #0d0b14 75%)`,
              }}
            >
              <span className="font-display text-7xl font-black" style={{ color: accent }}>
                {player.display_name
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            </div>
          )}
        </div>

        <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-night"
                  style={{ backgroundColor: accent }}
                >
                  {game?.name ?? "Esports Contender"}
                </span>
                <span className="inline-flex items-center gap-1 border border-teal/50 bg-teal/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-bright">
                  <Shield className="h-3 w-3" /> Verified Public Profile
                </span>
              </div>
              {isOwner ? (
                <EditProfileButton
                  initialDisplayName={player.display_name}
                  initialHandle={player.handle}
                  initialBio={player.bio}
                  initialAvatarUrl={player.avatar_url}
                />
              ) : null}
            </div>

            <div className="font-mono text-sm text-brass">@{player.handle}</div>
            <h1 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none">
              {player.display_name}
            </h1>
            <p className="text-sm sm:text-base text-ivory-muted leading-relaxed">
              {player.bio || "Competitive Hyderabad player on Charminar Arena."}
            </p>
          </div>

          <div className="text-[11px] text-ivory-muted border-t brass-hairline pt-4">
            Phone numbers, email addresses, and guardian consent records are kept strictly private.
          </div>
        </div>
      </div>

      {/* Affiliated Teams */}
      <section className="space-y-4">
        <h2 className="font-display font-black text-2xl text-ivory border-b brass-hairline pb-3">
          Affiliated Teams
        </h2>
        {teams.length === 0 ? (
          <p className="border brass-hairline bg-night-elevated p-6 text-sm text-ivory-muted">
            Currently listed as a Free Agent.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {teams.map((t) => (
              <Link
                key={t.id}
                href={`/teams/${t.slug}`}
                className="group border brass-hairline bg-night-elevated p-5 flex items-center justify-between hover:border-brass"
              >
                <div className="space-y-1">
                  <div className="font-mono text-xs text-brass">[{t.tag}] · {t.region}</div>
                  <div className="font-display font-extrabold text-2xl text-ivory group-hover:text-brass">
                    {t.name}
                  </div>
                </div>
                <ArrowUpRight className="h-5 w-5 text-brass" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
