import Link from "next/link";
import { getMatches } from "@/lib/data";
import { formatIST } from "@/lib/utils";
import { SectionHeading, StatusBadge } from "@/components/ui/arch-frame";
import { SampleBanner } from "@/components/ui/sample-banner";

export const metadata = { title: "Schedule" };
export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const { data: matches, meta } = await getMatches();
  const live = matches.filter((m) => m.status === "live");
  const upcoming = matches.filter((m) => m.status === "scheduled");
  const finished = matches.filter((m) => m.status === "completed");

  const renderGroup = (title: string, items: typeof matches, emptyText: string) => (
    <section className="space-y-4">
      <h2 className="font-display text-xl text-ivory">{title}</h2>
      {items.length === 0 ? (
        <p className="border brass-hairline bg-night-elevated/70 p-6 text-sm text-ivory-muted">
          {emptyText}
        </p>
      ) : (
        <div className="divide-y divide-white/10 border brass-hairline bg-night-elevated/90">
          {items.map((m) => (
            <div
              key={m.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-brass">
                  <span className="uppercase tracking-wider">{m.stage}</span>
                  {m.map_name ? <span>· {m.map_name}</span> : null}
                  <span>· {m.mode.toUpperCase()}</span>
                </div>
                <div className="font-semibold text-ivory">{m.title}</div>
                {m.tournament ? (
                  <Link
                    href={`/tournaments/${m.tournament.slug}`}
                    className="text-xs text-teal-bright hover:underline"
                  >
                    {m.tournament.title}
                  </Link>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs text-ivory-muted">{formatIST(m.starts_at)}</span>
                <StatusBadge status={m.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="India Standard Time (IST)"
        title="Match Schedule"
        description="Live, upcoming, and completed matches across all Hyderabad circuits."
      />
      <SampleBanner show={meta.isSampleMode} />
      {renderGroup("Live Now", live, "No live lobbies right now.")}
      {renderGroup("Upcoming", upcoming, "No upcoming matches scheduled yet.")}
      {renderGroup("Completed", finished, "No completed matches logged yet.")}
    </div>
  );
}
