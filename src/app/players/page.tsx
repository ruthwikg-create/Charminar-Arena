import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getGames, getPublicPlayers, getTeams } from "@/lib/data";
import { getSessionActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";
import { EditProfileButton } from "@/components/players/edit-profile-modal";

export const metadata = { title: "Players" };
export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const [playersRes, gamesRes, teamsRes, actor] = await Promise.all([
    getPublicPlayers(),
    getGames(),
    getTeams(),
    getSessionActor(),
  ]);

  let ownProfile: {
    display_name: string;
    handle: string;
    bio: string;
    avatar_url: string | null;
  } | null = null;

  if (actor?.playerId && isSupabaseConfigured()) {
    const sb = getServiceSupabase();
    const { data } = await sb
      .from("players")
      .select("display_name, handle, bio, avatar_url")
      .eq("id", actor.playerId)
      .maybeSingle();
    if (data) {
      ownProfile = data as {
        display_name: string;
        handle: string;
        bio: string;
        avatar_url: string | null;
      };
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-10 px-6 py-12 sm:px-10 lg:px-14">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b brass-hairline pb-6">
        <SectionHeading
          eyebrow="Official Contender Directory"
          title="Players"
          description="Verified handles, portraits, primary games, and team affiliations. Phone numbers and emails are never shown publicly."
        />
        {ownProfile ? (
          <EditProfileButton
            initialDisplayName={ownProfile.display_name}
            initialHandle={ownProfile.handle}
            initialBio={ownProfile.bio}
            initialAvatarUrl={ownProfile.avatar_url}
          />
        ) : (
          <Link
            href="/sign-in?redirect_url=/players"
            className="chamfer-sm inline-flex h-10 shrink-0 items-center justify-center bg-lac px-5 text-[11px] font-bold uppercase tracking-[0.16em] text-ivory hover:bg-lac-bright"
          >
            Sign In to Add Your Photo
          </Link>
        )}
      </div>

      <SampleBanner show={playersRes.meta.isSampleMode} />

      {playersRes.data.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated p-14 text-center text-ivory-muted">
          No public player profiles yet.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {playersRes.data.map((p) => {
            const game = gamesRes.data.find((g) => g.id === p.primary_game_id);
            const team = teamsRes.data.find((t) => t.captain_player_id === p.id);
            const accent = game?.accent_color ?? "#C59B45";
            return (
              <Link
                key={p.id}
                href={`/players/${p.handle}`}
                className="group border brass-hairline bg-night-elevated transition-colors hover:border-brass overflow-hidden flex flex-col"
              >
                <div className="relative h-56 w-full overflow-hidden bg-night border-b brass-hairline flex items-center justify-center">
                  {p.avatar_url ? (
                    <img
                      src={p.avatar_url}
                      alt={p.display_name}
                      className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center editorial-grid-lines"
                      style={{
                        background: `radial-gradient(circle at 50% 45%, ${accent}24, #0d0b14 72%)`,
                      }}
                    >
                      <span
                        className="font-display text-6xl font-black tracking-tight opacity-90"
                        style={{ color: accent }}
                      >
                        {p.display_name
                          .split(" ")
                          .map((w) => w[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-night"
                      style={{ backgroundColor: accent }}
                    >
                      {game?.short_name ?? "ARENA"}
                    </span>
                    {team ? (
                      <span className="border border-white/25 bg-night/85 px-2 py-0.5 font-mono text-[10px] text-ivory">
                        [{team.tag}]
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="font-mono text-[11px] text-brass">@{p.handle}</div>
                    <h2 className="font-display font-black text-2xl text-ivory group-hover:text-brass transition-colors mt-0.5">
                      {p.display_name}
                    </h2>
                    <p className="text-xs text-ivory-muted mt-1.5 line-clamp-2">
                      {p.bio || "Competitive esports contender in Hyderabad."}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t brass-hairline pt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory/75">
                    <span>{team ? team.name : "Free Agent"}</span>
                    <span className="inline-flex items-center gap-1 text-brass">
                      Profile <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
