import { getMatches } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import {
  getLatestMatchResultsData,
  getMediaVideos,
  getPublicParticipantsByTournament,
} from "@/lib/portal-data";
import { PageBanner } from "@/components/ui/page-banner";
import { ScheduleClient } from "@/components/schedule/schedule-client";

export const metadata = { title: "Schedule" };
export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const { features } = await checkPageFeature("schedule");
  const [matchesRes, resultsData, participantsMap, videosRes] = await Promise.all([
    getMatches(),
    getLatestMatchResultsData(),
    getPublicParticipantsByTournament(),
    features.media ? getMediaVideos() : Promise.resolve({ data: [], needsMigration: false }),
  ]);

  const scoresByMatch: Record<
    string,
    Array<{
      id: string;
      tournament_id: string;
      match_id: string;
      placement: number;
      kills: number;
      placement_points: number;
      total_points: number;
      team?: { id: string; name: string; tag: string } | null;
    }>
  > = {};

  for (const raw of resultsData.scores as Array<Record<string, unknown>>) {
    const mid = String(raw.match_id ?? "");
    if (!mid) continue;
    const arr = scoresByMatch[mid] ?? [];
    arr.push({
      id: String(raw.id),
      tournament_id: String(raw.tournament_id),
      match_id: mid,
      placement: Number(raw.placement),
      kills: Number(raw.kills),
      placement_points: Number(raw.placement_points),
      total_points: Number(raw.total_points),
      team: (raw.team as { id: string; name: string; tag: string } | null) ?? null,
    });
    scoresByMatch[mid] = arr;
  }
  for (const list of Object.values(scoresByMatch)) {
    list.sort((a, b) => b.total_points - a.total_points || a.placement - b.placement);
  }

  const participantsObj: Record<string, Array<{ id: string; team_name: string; status: string }>> =
    {};
  for (const [tid, list] of participantsMap.entries()) {
    participantsObj[tid] = list;
  }

  const vodByTournament: Record<string, string> = {};
  for (const v of videosRes.data) {
    if (v.tournament_id && !vodByTournament[v.tournament_id]) {
      vodByTournament[v.tournament_id] = v.youtube_video_id;
    }
  }

  return (
    <div className="w-full">
      <PageBanner
        eyebrow="India Standard Time (IST)"
        title="Match Schedule"
        description="Filter by status, month, or keyword. Inspect match scoreboards, registered squads, and linked YouTube VODs."
      />
      <div className="arena-container py-10">
      <ScheduleClient
        matches={matchesRes.data}
        scoresByMatch={scoresByMatch}
        participantsByTournament={participantsObj}
        vodByTournament={vodByTournament}
      />
      </div>
    </div>
  );
}
