import { getSessionActor } from "@/lib/auth";
import { getMatches } from "@/lib/data";
import { isClerkPublicConfigured, isSupabaseConfigured } from "@/lib/env";
import { SectionHeading } from "@/components/ui/arch-frame";
import { MyMatchesClient } from "@/components/matches/my-matches-client";

export const metadata = { title: "My Matches" };
export const dynamic = "force-dynamic";

export default async function MyMatchesPage() {
  const [actor, matchesRes] = await Promise.all([getSessionActor(), getMatches()]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Private Portal"
        title="My Matches"
        description="View your registrations, approval statuses, match times (IST), and encrypted Room IDs once released."
      />
      <MyMatchesClient
        matches={matchesRes.data.map((m) => ({
          id: m.id,
          tournament_id: m.tournament_id,
          title: m.title,
          map_name: m.map_name,
          starts_at: m.starts_at,
          status: m.status,
          room_released: m.room_released,
        }))}
        signedIn={Boolean(actor)}
        clerkEnabled={isClerkPublicConfigured()}
        supabaseEnabled={isSupabaseConfigured()}
      />
    </div>
  );
}
