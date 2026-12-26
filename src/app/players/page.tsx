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
import { extractPlayerMeta, formatKdRatio } from "@/lib/player-meta";
import { resolvePlayerTitle } from "@/lib/titles";
import { getServiceSupabase } from "@/lib/supabase";
import { PageBanner } from "@/components/ui/page-banner";
import { EditProfileButton } from "@/components/players/edit-profile-modal";
import { PlayerCardSkin } from "@/components/players/player-card-skin";
import { BadgeChip } from "@/components/players/player-badge-chip";
import { SignatureImage, SignatureText } from "@/components/players/signature-text";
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
    primary_game_id: string | null;
    in_game_name: string | null;
    in_game_id: string | null;
    play_role: string | null;
    instagram_url: string | null;
    youtube_url: string | null;
    x_url: string | null;
    discord_handle: string | null;
    twitch_url: string | null;
    name_changes_used: number;
    handle_changes_used: number;
    in_game_id_changes_used: number;
  } | null = null;

  if (actor?.playerId && isSupabaseConfigured()) {
    const sb = getServiceSupabase();
    const { data } = await sb
      .from("players")
      .select("display_name, handle, bio, avatar_url, signature, signature_url, card_theme, signature_font, title, primary_game_id, in_game_name, in_game_id, in_game_ids, instagram_url, youtube_url, x_url, discord_handle, twitch_url")
      .eq("id", actor.playerId)
      .maybeSingle();
    if (data) {
      const row = data as Record<string, unknown>;
      const meta = extractPlayerMeta(row.in_game_ids);
      ownProfile = {
        display_name: String(row.display_name ?? ""),
        handle: String(row.handle ?? ""),
        bio: String(row.bio ?? ""),
        avatar_url: (row.avatar_url as string | null) ?? null,
        signature: (row.signature as string | null) ?? null,
        signature_url: (row.signature_url as string | null) ?? null,
        card_theme: String(row.card_theme ?? "default"),
        signature_font: String(row.signature_font ?? "classic"),
        title: (row.title as string | null) ?? null,
        primary_game_id: (row.primary_game_id as string | null) ?? null,
        in_game_name: (row.in_game_name as string | null) ?? null,
        in_game_id: (row.in_game_id as string | null) ?? null,
        play_role: meta.play_role,
        instagram_url: (row.instagram_url as string | null) ?? null,
        youtube_url: (row.youtube_url as string | null) ?? null,
        x_url: (row.x_url as string | null) ?? null,
        discord_handle: (row.discord_handle as string | null) ?? null,
        twitch_url: (row.twitch_url as string | null) ?? null,
        name_changes_used: meta.name_changes_used,
        handle_changes_used: meta.handle_changes_used,
        in_game_id_changes_used: meta.in_game_id_changes_used,
      };
    }
  }

  const gameChoices = gamesRes.data.map((g) => ({
    id: g.id,
    name: g.name,
    short_name: g.short_name,
  }));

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
              initialPrimaryGameId={ownProfile.primary_game_id}
              initialInGameName={ownProfile.in_game_name}
              initialInGameId={ownProfile.in_game_id}
              initialPlayRole={ownProfile.play_role}
              initialInstagramUrl={ownProfile.instagram_url}
              initialYoutubeUrl={ownProfile.youtube_url}
              initialXUrl={ownProfile.x_url}
              initialDiscordHandle={ownProfile.discord_handle}
              initialTwitchUrl={ownProfile.twitch_url}
              initialNameChangesUsed={ownProfile.name_changes_used}
              initialHandleChangesUsed={ownProfile.handle_changes_used}
              initialIgIdChangesUsed={ownProfile.in_game_id_changes_used}
              games={gameChoices}
              isStaff={isStaffRole(actor?.role)}
              trophies={showcaseTrophies}
              badges={showcaseBadges}
            />
          ) : (
            <Link
              href="/sign-in?redirect_url=/players"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-[8px] border border-white/25 bg-white px-5 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#0a0a0c] hover:bg-neutral-200 transition-colors"
            >
              Sign In to Edit Your Profile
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
            const titleDef = resolvePlayerTitle(p.title);
            const tags = p.tags ?? [];
            const kd = formatKdRatio(p.kills, p.deaths);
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
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                    <span className="bg-brand px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-brand-ink">
                      {game?.short_name ?? "ARENA"}
                    </span>
                    {p.play_role ? (
                      <span className="border border-white/40 bg-surface-stage/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        {p.play_role}
                      </span>
                    ) : null}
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
                    {titleDef ? (
                      <div className="mt-1.5">
                        <span
                          className="inline-flex border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                          style={{
                            color: `var(--badge-${titleDef.tone}-fg)`,
                            borderColor: `var(--badge-${titleDef.tone}-border)`,
                            backgroundColor: `var(--badge-${titleDef.tone}-bg)`,
                          }}
                        >
                          {titleDef.label}
                        </span>
                      </div>
                    ) : null}
                    <p className="text-xs text-ivory-muted mt-1.5 line-clamp-2">
                      {p.bio || "Competitive esports player on Charminar Arena."}
                    </p>
                    {tags.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="border border-brand/50 bg-brand-tint px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-brand-strong"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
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
                  {p.signature_url || p.signature ? (
                    <div className="pt-2 border-t brass-hairline/60 flex items-center min-h-[34px]">
                      {p.signature_url ? (
                        <SignatureImage src={p.signature_url} alt={`${p.display_name} signature`} size="xs" />
                      ) : (
                        <SignatureText
                          text={p.signature}
                          fontValue={p.signature_font}
                          size="xs"
                          className="truncate"
                        />
                      )}
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-ivory-muted tabular-nums">
                      <span>{p.matches_played} MP</span>
                      <span>{p.kills}K</span>
                      <span className="text-brass">K/D {kd}</span>
                    </div>
                    <div className="flex items-center justify-between border-t brass-hairline pt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory/75">
                      <span>{team ? team.name : "Free Agent"}</span>
                      <span className="inline-flex items-center gap-1 text-brass">
                        Profile <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </div>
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
