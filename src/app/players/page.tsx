import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  getBadgesForPlayer,
  getBadgesForPlayers,
  getGames,
  getPublicPlayers,
  getTeams,
  getTrophiesForPlayer,
  getTrophiesForPlayers,
} from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import { PageBanner } from "@/components/ui/page-banner";
import { EditProfileButton } from "@/components/players/edit-profile-modal";
import { PlayerCardSkin } from "@/components/players/player-card-skin";
import { BadgeChip } from "@/components/players/player-badge-chip";
import { TrophyBadge } from "@/components/players/trophy-badge";

export const metadata = { title: "Players" };
export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  await checkPageFeature("players");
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
    signature: string | null;
    signature_url: string | null;
    card_theme: string;
    signature_font: string;
    title: string | null;
  } | null = null;

  if (actor?.playerId && isSupabaseConfigured()) {
    const sb = getServiceSupabase();
    const { data } = await sb
      .from("players")
      .select("display_name, handle, bio, avatar_url, signature, signature_url, card_theme, signature_font, title")
      .eq("id", actor.playerId)
      .maybeSingle();
    if (data) {
      ownProfile = data as {
        display_name: string;
        handle: string;
        bio: string;
        avatar_url: string | null;
        signature: string | null;
        signature_url: string | null;
        card_theme: string;
        signature_font: string;
        title: string | null;
      };
    }
  }

  const [trophiesByPlayer, badgesByPlayer, ownerTrophies, ownerBadges] = await Promise.all([
    getTrophiesForPlayers(playersRes.data.map((p) => p.id)),
    getBadgesForPlayers(playersRes.data.map((p) => p.id)),
    ownProfile && actor?.playerId ? getTrophiesForPlayer(actor.playerId, true) : Promise.resolve([]),
    ownProfile && actor?.playerId ? getBadgesForPlayer(actor.playerId, true) : Promise.resolve([]),
  ]);

  const showcaseTrophies = ownerTrophies.map((t) => ({
    id: t.id,
    title: t.title,
    count: t.count,
    hidden_by_player: t.hidden_by_player,
  }));
  const showcaseBadges = ownerBadges.map((b) => ({
    id: b.id,
    label: b.badge.label,
    icon_key: b.badge.icon_key,
    tone: b.badge.tone,
    description: b.badge.description,
    is_visible: b.is_visible,
  }));

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="Official Contender Directory"
        title="Players"
        description="Verified handles, portraits, primary games, and team affiliations. Private contact info is never shown publicly."
        action={
          ownProfile ? (
            <EditProfileButton
              initialDisplayName={ownProfile.display_name}
              initialHandle={ownProfile.handle}
              initialBio={ownProfile.bio}
              initialAvatarUrl={ownProfile.avatar_url}
              initialSignature={ownProfile.signature}
              initialSignatureUrl={ownProfile.signature_url}
              initialTitle={ownProfile.title}
              initialCardTheme={ownProfile.card_theme}
              initialSignatureFont={ownProfile.signature_font}
              isStaff={isStaffRole(actor?.role)}
              trophies={showcaseTrophies}
              badges={showcaseBadges}
            />
          ) : (
            <Link
              href="/sign-in?redirect_url=/players"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-[8px] bg-surface-stage px-5 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-fg-on-stage hover:opacity-90 transition-opacity"
            >
              Sign In to Add Your Photo
            </Link>
          )
        }
      />
      <div className="arena-container space-y-10 py-10">

      {playersRes.data.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated p-14 text-center text-ivory-muted">
          No public player profiles yet.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {playersRes.data.map((p) => {
            const game = gamesRes.data.find((g) => g.id === p.primary_game_id);
            const team = teamsRes.data.find((t) => t.captain_player_id === p.id);
            const trophies = trophiesByPlayer[p.id] ?? [];
            const badges = badgesByPlayer[p.id] ?? [];
            return (
              <Link
                key={p.id}
                href={`/players/${p.handle}`}
                className="group flex border brass-hairline bg-night-elevated transition-colors hover:border-brass overflow-hidden"
              >
                <PlayerCardSkin cardTheme={p.card_theme} className="flex w-full flex-col">
                <div className="relative aspect-square w-full overflow-hidden bg-night border-b brass-hairline flex items-center justify-center">
                  {p.avatar_url ? (
                    <img
                      src={p.avatar_url}
                      alt={p.display_name}
                      className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center deccan-stage-dark"
                    >
                      <span className="font-display text-6xl tracking-tight text-brand">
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
                    <span className="bg-brand px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-ink">
                      {game?.short_name ?? "ARENA"}
                    </span>
                    {team ? (
                      <span className="border border-line bg-surface-stage/85 px-2 py-0.5 font-mono text-[10px] text-white">
                        [{team.tag}]
                      </span>
                    ) : null}
                  </div>
                  {trophies.length > 0 ? (
                    <div className="absolute top-3 right-3 z-20 flex flex-wrap justify-end gap-1.5">
                      {trophies.slice(0, 3).map((t) => (
                        <TrophyBadge key={t.id} trophy={t} size="sm" tooltip={false} />
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="font-mono text-[11px] text-brass">@{p.handle}</div>
                    <h2 className="font-display font-black text-2xl text-ivory group-hover:text-brass transition-colors mt-0.5">
                      {p.display_name}
                      {actor?.playerId === p.id ? (
                        <span className="ml-2 align-middle bg-brand px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-brand-ink">
                          You
                        </span>
                      ) : null}
                    </h2>
                    <p className="text-xs text-ivory-muted mt-1.5 line-clamp-2">
                      {p.bio || "Competitive esports contender in Hyderabad."}
                    </p>
                    {badges.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {badges.slice(0, 4).map((b) => (
                          <BadgeChip
                            key={b.id}
                            badge={b.badge}
                            variant="chip"
                            tooltip={false}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between border-t brass-hairline pt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory/75">
                    <span>{team ? team.name : "Free Agent"}</span>
                    <span className="inline-flex items-center gap-1 text-brass">
                      Profile <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
                </PlayerCardSkin>
              </Link>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
