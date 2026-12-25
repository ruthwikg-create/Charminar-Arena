import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { requireAdminOrNotFound } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { isRoomEncryptionConfigured } from "@/lib/crypto";
import { AdminDashboard } from "@/components/admin/admin-dashboard";

export const metadata = {
  title: "Admin Desk",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const sp = await searchParams;
  // Returns 404 Not Found to unauthenticated visitors and regular players.
  const { actor, mfaRequired, accessDisabledReason, effectivePermissions } =
    await requireAdminOrNotFound();

  if (mfaRequired) {
    return (
      <div className="arena-container max-w-xl py-16">
        <div className="panel-ds border-2 border-danger p-8 space-y-4 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-danger" />
          <h1 className="font-display text-2xl text-ivory">
            Two-Factor Authentication (2FA) Required
          </h1>
          <p className="text-sm text-ivory-muted leading-relaxed">
            For platform security, all Admin and Sub-Admin accounts must enable two-factor
            authentication before accessing the Admin Desk. Open your account security settings in
            Clerk (Profile → Manage account → Security → Two-step verification), turn it on, then
            refresh this page.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/admin"
              className="inline-flex h-10 items-center border border-fg bg-brand px-5 text-xs font-bold uppercase tracking-wider text-brand-ink"
            >
              I Enabled 2FA — Refresh
            </Link>
            <Link
              href="/"
              className="inline-flex h-10 items-center border border-line-strong px-5 text-xs font-bold uppercase tracking-wider text-ivory"
            >
              Back Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (accessDisabledReason) {
    return (
      <div className="arena-container max-w-xl py-16">
        <div className="panel-ds border-2 border-brass p-8 space-y-4 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-brass" />
          <h1 className="font-display text-2xl text-ivory">Sub-Admin Access Disabled</h1>
          <p className="text-sm text-ivory-muted leading-relaxed">{accessDisabledReason}</p>
          <Link
            href="/"
            className="inline-flex h-10 items-center border border-fg bg-night px-5 text-xs font-bold uppercase tracking-wider text-ivory"
          >
            Back Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="arena-container py-8">
      <AdminDashboard
        adminName={actor.displayName}
        adminRole={actor.role}
        effectivePermissions={effectivePermissions}
        supabaseEnabled={isSupabaseConfigured()}
        roomEncryptionReady={isRoomEncryptionConfigured()}
        viewerPlayerId={actor.playerId}
        initialTab={sp.tab}
      />
    </div>
  );
}
