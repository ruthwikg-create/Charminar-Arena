import Link from "next/link";
import { notFound } from "next/navigation";
import { getTeamBySlug } from "@/lib/data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";

export const dynamic = "force-dynamic";

export default async function TeamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { team, members, scores, meta } = await getTeamBySlug(slug);
  if (!team) notFound();

  const totalKills = scores.reduce((acc, s) => acc + Number(s.kills), 0);
  const totalPts = scores.reduce((acc, s) => acc + Number(s.total_points), 0);
  const wins = scores.filter((s) => s.placement === 1).length;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <SampleBanner show={meta.isSampleMode} />
      <SectionHeading
        eyebrow={`Roster · ${team.region}`}
        title={`${team.name} [${team.tag}]`}
        description={team.bio}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5">
          <div className="text-[10px] uppercase tracking-widest text-brass">Total Points</div>
          <div className="font-display text-3xl text-ivory mt-1">{totalPts}</div>
        </div>
        <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5">
          <div className="text-[10px] uppercase tracking-widest text-teal-bright">Kills</div>
          <div className="font-display text-3xl text-ivory mt-1">{totalKills}</div>
        </div>
        <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5">
          <div className="text-[10px] uppercase tracking-widest text-lac-bright">Wins</div>
          <div className="font-display text-3xl text-ivory mt-1">{wins}</div>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl text-ivory">Members</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {members.map((m) => (
            <Link
              key={m.id}
              href={m.player ? `/players/${m.player.handle}` : "#"}
              className="flex items-center justify-between border brass-hairline bg-night-elevated/90 px-4 py-3 hover:border-brass"
            >
              <div>
                <div className="font-semibold text-ivory">{m.in_game_name}</div>
                <div className="text-xs text-ivory-muted uppercase tracking-wider">{m.role}</div>
              </div>
              <span className="font-mono text-xs text-brass">@{m.player?.handle ?? "player"}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl text-ivory">Recent Match Scores</h2>
        {scores.length === 0 ? (
          <p className="text-sm text-ivory-muted">No match scores recorded yet.</p>
        ) : (
          <div className="overflow-x-auto border brass-hairline bg-night-elevated/90">
            <table className="w-full text-left text-sm">
              <thead className="border-b brass-hairline text-[11px] uppercase tracking-wider text-brass">
                <tr>
                  <th className="px-4 py-3">Placement</th>
                  <th className="px-4 py-3">Kills</th>
                  <th className="px-4 py-3">Placement Pts</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {scores.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 text-ivory font-semibold">#{s.placement}</td>
                    <td className="px-4 py-3 text-ivory-muted">{s.kills}</td>
                    <td className="px-4 py-3 text-ivory-muted">{s.placement_points}</td>
                    <td className="px-4 py-3 text-right font-display text-brass">
                      {s.total_points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
