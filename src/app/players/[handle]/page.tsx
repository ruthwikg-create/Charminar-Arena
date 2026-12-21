import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicPlayerByHandle } from "@/lib/data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";

export const dynamic = "force-dynamic";

export default async function PlayerProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const { player, teams, meta } = await getPublicPlayerByHandle(handle);
  if (!player) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <SampleBanner show={meta.isSampleMode} />
      <SectionHeading
        eyebrow={`@${player.handle}`}
        title={player.display_name}
        description={player.bio || "Hyderabad esports competitor."}
      />
      <div className="chamfer-sm border brass-hairline bg-night-elevated/90 p-6 space-y-4">
        <h2 className="font-display text-lg text-ivory">Affiliated Teams</h2>
        {teams.length === 0 ? (
          <p className="text-sm text-ivory-muted">No public teams linked yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {teams.map((t) => (
              <Link
                key={t.id}
                href={`/teams/${t.slug}`}
                className="border border-brass/30 bg-night px-4 py-3 flex items-center justify-between hover:border-brass"
              >
                <span className="font-semibold text-ivory">{t.name}</span>
                <span className="font-mono text-xs text-brass">[{t.tag}]</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
