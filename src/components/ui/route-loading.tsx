export function RouteLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6" role="status" aria-live="polite">
      <div className="h-4 w-36 bg-[#f0a02c]/35 mb-4 animate-pulse" />
      <div className="h-10 w-80 bg-surface-elevated mb-8 animate-pulse" />
      <div className="grid gap-6 md:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="chamfer h-64 border brass-hairline bg-night-elevated/70 animate-pulse" />
        ))}
      </div>
      <span className="sr-only">Loading arena content…</span>
    </div>
  );
}
