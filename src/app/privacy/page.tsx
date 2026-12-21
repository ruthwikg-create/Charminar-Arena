import { getSessionActor } from "@/lib/auth";
import { SectionHeading } from "@/components/ui/arch-frame";
import { DeletionRequestForm } from "@/components/privacy/deletion-request-form";

export const metadata = { title: "Privacy & Data Deletion" };
export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const actor = await getSessionActor();

  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-12 sm:px-6">
      <SectionHeading
        eyebrow="Player Safety & Data Rights"
        title="Privacy Policy"
        description="How Charminar Arena protects personal data, minor participants, and room credentials."
      />

      <section className="chamfer-sm border brass-hairline bg-night-elevated/90 p-6 space-y-4 text-sm text-ivory-muted leading-relaxed">
        <h2 className="font-display text-lg text-ivory">1. Data We Collect</h2>
        <p>
          We use Clerk for authentication and never store or handle account passwords ourselves.
          During tournament registration we collect team name, in-game names, in-game IDs, and
          captain phone number strictly for lobby verification and match coordination.
        </p>

        <h2 className="font-display text-lg text-ivory pt-2">2. Strictly Private Fields</h2>
        <p>
          Phone numbers, emails, and guardian names are never shown on public tournament pages,
          leaderboards, team profiles, or player profiles. Match room passwords are encrypted at
          rest using AES-256-GCM and decrypted solely for approved participants after release.
        </p>

        <h2 className="font-display text-lg text-ivory pt-2">3. Players Under 18</h2>
        <p>
          Participants under 18 years of age must declare minor status and submit parent or
          guardian consent before registering. Database constraints reject minor registrations
          lacking explicit consent.
        </p>

        <h2 className="font-display text-lg text-ivory pt-2">4. Security & Retention</h2>
        <p>
          All database tables enforce PostgreSQL Row Level Security (RLS) with deny-by-default
          policies. You may request deletion and anonymization of your personal data below.
        </p>
      </section>

      <section className="chamfer-sm border border-lac/45 bg-night-elevated/90 p-6 space-y-4">
        <h2 className="font-display text-xl text-ivory">Request Account & Data Deletion</h2>
        <DeletionRequestForm signedIn={Boolean(actor)} />
      </section>
    </div>
  );
}
