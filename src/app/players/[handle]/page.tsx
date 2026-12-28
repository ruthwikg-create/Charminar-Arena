import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, Shield } from "lucide-react";
import {
  getBadgesForPlayer,
  getGames,
  getPublicPlayerByHandle,
  getPublicPlayers,
  getTrophiesForPlayer,
} from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { BADGE_CATEGORIES } from "@/lib/badges";
import { extractPlayerMeta, formatKdRatio } from "@/lib/player-meta";
import { extractPlayerCard, resolvePlayerCard } from "@/lib/player-card";
import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import { resolvePlayerTitle } from "@/lib/titles";
import { EditProfileButton } from "@/components/players/edit-profile-modal";
import { PlayerCardSkin } from "@/components/players/player-card-skin";
import { PlayerCardViewer } from "@/components/players/player-card-viewer";
import { BadgeShelf } from "@/components/players/player-badge-chip";
import { SignatureImage } from "@/components/players/signature-text";
import { BackButton } from "@/components/layout/back-button";
import { TrophyCabinet, TrophyCornerStrip } from "@/components/players/trophy-badge";

/** Friendly section titles for the grouped badge display. */
const BADGE_SECTION_TITLES: Record<string, string> = {
  role: "Roles",
  weapon: "Weapon Roles",
  achievement: "Achievements",
  custom: "Badges",
};

export const dynamic = "force-dynamic";

export default async function PlayerProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { handle } = await params;
  const sp = await searchParams;
  await checkPageFeature("players");
  const [{ player, teams }, gamesRes, actor, playersRes] = await Promise.all([
    getPublicPlayerByHandle(handle),
    getGames(),
    getSessionActor(),
    getPublicPlayers(),
  ]);
  if (!player) notFound();

  const isOwner = Boolean(actor?.playerId && actor.playerId === player.id);
  const specialTitle = resolvePlayerTitle(player.title);
  const playerTags = player.tags ?? [];
  const playerWins = player.wins ?? 0;
  const gameChoices = gamesRes.data.map((g) => ({
    id: g.id,
    name: g.name,
    short_name: g.short_name,
  }));

  const [trophies, visibleBadges, ownerTrophies, ownerBadges, ownerMetaRes, ownerRoleRes] = await Promise.all([
    getTrophiesForPlayer(player.id),
    getBadgesForPlayer(player.id),
    isOwner ? getTrophiesForPlayer(player.id, true) : Promise.resolve([]),
    isOwner ? getBadgesForPlayer(player.id, true) : Promise.resolve([]),
    isOwner && isSupabaseConfigured()
      ? getServiceSupabase().from("players").select("in_game_ids").eq("id", player.id).maybeSingle()
      : Promise.resolve({ data: null }),
    isOwner && isSupabaseConfigured()
      ? getServiceSupabase()
          .from("team_members")
          .select("team_id, role")
          .eq("player_id", player.id)
      : Promise.resolve({ data: null }),
  ]);
  const ownerMeta = extractPlayerMeta(ownerMetaRes?.data?.in_game_ids);

  // Player Card is strictly private to the profile owner — NEVER computed or exposed to other visitors.
  const ownerCard = (() => {
    if (!isOwner) return null;
    const rawMems = (ownerRoleRes?.data ?? []) as Array<{ team_id: string; role: string }>;
    const teamIds = new Set(teams.map((t) => t.id));
    const validMems = rawMems.filter((m) => teamIds.has(m.team_id));
    const primaryMem = validMems.find((m) => m.role === "captain") ?? validMems[0] ?? null;
    const primaryTeam = primaryMem
      ? (teams.find((t) => t.id === primaryMem.team_id) ?? null)
      : (teams[0] ?? null);
    const storedCard = isSupabaseConfigured()
      ? extractPlayerCard(ownerMetaRes?.data?.in_game_ids)
      : null;
    const resolved = resolvePlayerCard({
      player,
      team: primaryTeam,
      teamRole: primaryMem?.role ?? null,
      config: storedCard,
    });
    return resolved.enabled ? resolved : null;
  })();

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

  const game = gamesRes.data.find((g) => g.id === player.primary_game_id);
  const accent = game?.accent_color ?? "#C59B45";

  // Overall career rank by total kills across the public player directory.
  const ranked = [...playersRes.data].sort((a, b) => b.kills - a.kills);
  const rankIndex = ranked.findIndex((p) => p.id === player.id);
  const overallRank = rankIndex >= 0 ? rankIndex + 1 : null;
  const totalPlayers = ranked.length;
  const kd = formatKdRatio(player.kills, player.deaths);

  const socials: Array<{ label: string; href: string }> = [
    player.instagram_url ? { label: "Instagram", href: player.instagram_url } : null,
    player.youtube_url ? { label: "YouTube", href: player.youtube_url } : null,
    player.x_url ? { label: "X", href: player.x_url } : null,
    player.twitch_url ? { label: "Twitch", href: player.twitch_url } : null,
    player.discord_handle
      ? { label: "Discord", href: `https://discord.com/users/${encodeURIComponent(player.discord_handle)}` }
      : null,
  ].filter((s): s is { label: string; href: string } => Boolean(s));

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-6 py-12 sm:px-10">
      <BackButton fallbackHref="/players" label="All Players" />

      {/* Official Esports Player Header Card */}
      <PlayerCardSkin
        cardTheme={player.card_theme}
        className="border brass-hairline bg-night-elevated grid md:grid-cols-12 overflow-hidden"
      >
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
          {trophies.length > 0 ? (
            <div className="absolute top-3 right-3 z-20 rounded-sm bg-night/70 p-2 backdrop-blur-sm">
              <TrophyCornerStrip trophies={trophies} />
            </div>
          ) : null}
        </div>

        <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-night"
                  style={{ backgroundColor: accent }}
                >
                  {game?.name ?? "Esports Contender"}
                </span>
                {player.play_role ? (
                  <span className="border border-brass/70 bg-brand-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-strong">
                    {player.play_role}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1 border border-teal/50 bg-success-bg px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-bright">
                  <Shield className="h-3 w-3" /> Verified Public Profile
                </span>
                {specialTitle ? (
                  <span
                    className="inline-flex items-center gap-1 border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      color: `var(--badge-${specialTitle.tone}-fg)`,
                      borderColor: `var(--badge-${specialTitle.tone}-border)`,
                      backgroundColor: `var(--badge-${specialTitle.tone}-bg)`,
                    }}
                  >
                    {specialTitle.label}
                  </span>
                ) : null}
              </div>
              {isOwner ? (
                <EditProfileButton
                  initialDisplayName={player.display_name}
                  initialHandle={player.handle}
                  initialBio={player.bio}
                  initialAvatarUrl={player.avatar_url}
                  initialSignatureUrl={player.signature_url}
                  initialTitle={player.title}
                  initialCardTheme={player.card_theme}
                  initialPrimaryGameId={player.primary_game_id}
                  initialInGameName={player.in_game_name}
                  initialInGameId={player.in_game_id}
                  initialPlayRole={player.play_role ?? null}
                  initialInstagramUrl={player.instagram_url}
                  initialYoutubeUrl={player.youtube_url}
                  initialXUrl={player.x_url}
                  initialDiscordHandle={player.discord_handle}
                  initialTwitchUrl={player.twitch_url}
                  initialNameChangesUsed={ownerMeta.name_changes_used}
                  initialHandleChangesUsed={ownerMeta.handle_changes_used}
                  initialIgIdChangesUsed={ownerMeta.in_game_id_changes_used}
                  games={gameChoices}
                  isStaff={isStaffRole(actor?.role)}
                  autoOpen={sp.edit === "1"}
                  trophies={showcaseTrophies}
                  badges={showcaseBadges}
                />
              ) : null}
            </div>

            <div className="font-mono text-sm text-brass">@{player.handle}</div>
            <h1 className="font-display font-black text-4xl sm:text-5xl text-ivory leading-none">
              {player.display_name}
              {isOwner ? (
                <span className="ml-3 align-middle bg-brand px-2 py-1 font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-brand-ink">
                  You
                </span>
              ) : null}
            </h1>
            <p className="text-sm sm:text-base text-ivory-muted leading-relaxed">
              {player.bio || "Competitive esports player on Charminar Arena."}
            </p>
            {playerTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {playerTags.map((tag) => (
                  <span
                    key={tag}
                    className="border border-brand/50 bg-brand-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-strong"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ) : null}
            {player.in_game_name || player.in_game_id ? (
              <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 font-mono text-xs text-ivory-muted">
                {player.in_game_name ? (
                  <span>
                    IGN: <span className="text-ivory">{player.in_game_name}</span>
                  </span>
                ) : null}
                {player.in_game_id ? (
                  <span>
                    Game ID: <span className="text-ivory">{player.in_game_id}</span>
                  </span>
                ) : null}
              </div>
            ) : null}
            {player.signature_url ? (
              <div className="flex items-center gap-3 pt-3">
                <span className="h-px w-6 shrink-0 bg-brand/60" aria-hidden />
                <SignatureImage src={player.signature_url} alt={`${player.display_name} signature`} size="md" />
              </div>
            ) : null}
            {visibleBadges.length > 0 ? (
              <div className="space-y-3 pt-3">
                {BADGE_CATEGORIES.map((cat) => {
                  const badges = visibleBadges
                    .filter((b) => b.badge.category === cat.value)
                    .map((b) => b.badge);
                  if (badges.length === 0) return null;
                  return (
                    <div key={cat.value} className="space-y-2">
                      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                        {BADGE_SECTION_TITLES[cat.value] ?? cat.label}
                      </div>
                      <BadgeShelf badges={badges} />
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="text-[11px] text-ivory-muted border-t brass-hairline pt-4">
            Phone numbers, email addresses, and guardian consent records are kept strictly private.
          </div>
        </div>
      </PlayerCardSkin>

      {/* Owner-Only Official Player Card (Front & Back + PNG Download) */}
      {isOwner && ownerCard ? <PlayerCardViewer card={ownerCard} /> : null}

      {/* Career Card */}
      <section className="space-y-4">
        <h2 className="font-display font-black text-2xl text-ivory border-b brass-hairline pb-3">
          Career Card
        </h2>
        <div className="border brass-hairline bg-night-elevated">
          <div className="grid grid-cols-2 divide-x divide-y brass-hairline sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
            <div className="p-5 text-center">
              <div className="font-display font-black text-3xl text-ivory tabular-nums">{kd}</div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                K/D Ratio
              </div>
            </div>
            <div className="p-5 text-center">
              <div className="font-display font-black text-3xl text-brass tabular-nums">
                {overallRank ? `#${overallRank}` : "—"}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                {totalPlayers > 1 ? `Rank of ${totalPlayers}` : "Overall Rank"}
              </div>
            </div>
            <div className="p-5 text-center">
              <div className="font-display font-black text-3xl text-ivory tabular-nums">
                {player.matches_played}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                Games Played
              </div>
            </div>
            <div className="p-5 text-center">
              <div className="font-display font-black text-3xl text-brass tabular-nums">
                {playerWins}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                Wins
              </div>
            </div>
            <div className="p-5 text-center">
              <div className="font-display font-black text-3xl text-teal-bright tabular-nums">
                {player.kills}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                Kills
              </div>
            </div>
            <div className="p-5 text-center">
              <div className="font-display font-black text-3xl text-ivory tabular-nums">
                {player.deaths}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                Deaths
              </div>
            </div>
          </div>
          {socials.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 border-t brass-hairline px-5 py-4">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                Socials
              </span>
              {socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 border border-line px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-brass hover:border-brass"
                >
                  {s.label} <ArrowUpRight className="h-3 w-3" />
                </a>
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Trophies Secured */}
      <TrophyCabinet trophies={trophies} />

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
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-line bg-night overflow-hidden p-1">
                    {t.logo_url ? (
                      <img src={t.logo_url} alt={t.name} className="h-full w-full object-contain" />
                    ) : (
                      <span className="font-mono text-xs font-bold text-brass">{t.tag}</span>
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="font-mono text-xs text-brass">[{t.tag}] · {t.region}</div>
                    <div className="font-display font-extrabold text-2xl text-ivory group-hover:text-brass truncate">
                      {t.name}
                    </div>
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
