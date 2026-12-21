import { Info } from "lucide-react";

export function SampleBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="mb-6 flex items-start gap-3 border border-brass/40 bg-brass/10 px-4 py-3 text-xs sm:text-sm text-ivory">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-brass" aria-hidden="true" />
      <p>
        <strong className="text-brass uppercase tracking-wider mr-1.5">Sample Preview:</strong>
        Showing built-in sample tournaments and profiles because Supabase credentials are not yet
        configured in <code className="font-mono text-brass">.env.local</code>. No personal data or
        room passwords are stored here.
      </p>
    </div>
  );
}
