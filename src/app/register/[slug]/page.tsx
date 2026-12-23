import Link from "next/link";
import { notFound } from "next/navigation";
import { getTournamentBySlug } from "@/lib/data";
import { checkPageFeature } from "@/lib/feature-guard";
import { getSessionActor } from "@/lib/auth";
import { isClerkPublicConfigured, isSupabaseConfigured } from "@/lib/env";
import { getRegistrationEligibility } from "@/lib/scoring";
import { SectionHeading } from "@/components/ui/arch-frame";
import { Button } from "@/components/ui/button";
import { RegistrationForm } from "@/components/registration/registration-form";
import { BackButton } from "@/components/layout/back-button";

export const dynamic = "force-dynamic";

export default async function RegisterTournamentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await checkPageFeature("registration");
  await checkPageFeature("tournaments");
  const [{ tournament }, actor] = await Promise.all([
    getTournamentBySlug(slug),
    getSessionActor(),
  ]);
  if (!tournament) notFound();

  const eligibility = getRegistrationEligibility({
    status: tournament.status,
    max_slots: tournament.max_slots,
    used_slots: tournament.used_slots ?? 0,
    registration_opens_at: tournament.registration_opens_at,
    registration_closes_at: tournament.registration_closes_at,
    closed_reason: tournament.closed_reason,
  });

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6">
      <BackButton fallbackHref={`/tournaments/${tournament.slug}`} label="Back to Tournament" />
      <SectionHeading
        eyebrow="Squad Deployment"
        title={tournament.title}
        description={`${tournament.game?.name ?? ""} · ${tournament.mode.toUpperCase()} · ${tournament.slots_left ?? tournament.max_slots} slots left`}
      />

      {!eligibility.canRegister ? (
        <div className="chamfer border border-danger bg-danger-bg p-8 space-y-4">
          <h2 className="font-display text-2xl text-ivory">Registration Unavailable</h2>
          <p className="text-sm text-ivory-muted">{eligibility.reason}</p>
          <Button asChild variant="outline">
            <Link href={`/tournaments/${tournament.slug}`}>Back to Tournament Details</Link>
          </Button>
        </div>
      ) : (
        <RegistrationForm
          tournament={tournament}
          signedIn={Boolean(actor)}
          clerkEnabled={isClerkPublicConfigured()}
          supabaseEnabled={isSupabaseConfigured()}
        />
      )}
    </div>
  );
}
