import { requireAdminOrNotFound } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { isRoomEncryptionConfigured } from "@/lib/crypto";
import { AdminDashboard } from "@/components/admin/admin-dashboard";

export const metadata = {
  title: "Admin Desk",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  // Returns 404 Not Found to unauthenticated visitors and non-admin players
  const actor = await requireAdminOrNotFound();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <AdminDashboard
        adminName={actor.displayName}
        supabaseEnabled={isSupabaseConfigured()}
        roomEncryptionReady={isRoomEncryptionConfigured()}
      />
    </div>
  );
}
