import Link from "next/link";
import { getPublicPlayers } from "@/lib/data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";

export const metadata = { title: "Players" };
export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const { data: players, meta } = await getPublicPlayers();
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Contenders"
        title="Player Profiles"
        description="Public handles and profiles only — emails and phone numbers are never shared."
      />
      <SampleBanner show={meta.isSampleMode} />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {players.map((p) => (
          <Link
            key={p.id}
            href={`/players/${p.handle}`}
            className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 hover:border-brass space-y-2"
          >
            <div className="text-[11px] font-mono text-brass">@{p.handle}</div>
            <div className="font-display text-lg text-ivory">{p.display_name}</div>
            <p className="text-sm text-ivory-muted line-clamp-2">{p.bio || "Arena contender."}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
