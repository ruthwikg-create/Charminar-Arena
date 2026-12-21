import Link from "next/link";
import { getTeams } from "@/lib/data";
import { SectionHeading } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";
import { TiltCard } from "@/components/ui/tilt-card";

export const metadata = { title: "Teams" };
export const dynamic = "force-dynamic";

export default async function TeamsPage() {
  const { data: teams, meta } = await getTeams();
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Competing Rosters"
        title="Teams"
        description="Public squad profiles across Hyderabad. Private phone numbers and emails are never displayed."
      />
      <SampleBanner show={meta.isSampleMode} />
      {teams.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated/80 p-12 text-center text-ivory-muted">
          No teams registered yet.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => (
            <Link key={t.id} href={`/teams/${t.slug}`} className="block">
              <TiltCard className="p-6 h-full space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center border border-brass/60 bg-night font-display text-sm text-brass">
                    {t.tag}
                  </div>
                  <span className="text-[11px] uppercase tracking-wider text-teal-bright">
                    {t.region}
                  </span>
                </div>
                <h3 className="font-display text-xl text-ivory">{t.name}</h3>
                <p className="text-sm text-ivory-muted line-clamp-3">{t.bio || "Competitive roster."}</p>
              </TiltCard>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
