export default function Loading() {
  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-6 bg-[#050507]"
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 45%, rgba(168, 18, 40, 0.16) 0%, rgba(5, 5, 7, 0.96) 62%, #020203 100%)",
      }}
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <svg
          viewBox="0 0 100 100"
          className="h-full w-full animate-spin"
          style={{ animationDuration: "1.6s" }}
          aria-hidden="true"
        >
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="2.5"
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="#dc1f3a"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="96 180"
          />
        </svg>
        <span
          className="absolute h-10 w-10 rounded-full border border-[#dc1f3a]/35 bg-[#0b090d] shadow-[0_0_24px_rgba(220,31,58,0.45)] animate-pulse"
          aria-hidden="true"
        />
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <span className="font-display text-lg uppercase tracking-[0.2em] text-[#f2eef0]">
          Charminar Arena
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#9a8f96]">
          Entering The Arena
        </span>
      </div>
    </div>
  );
}
