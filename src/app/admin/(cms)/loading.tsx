/** Shown instantly while an admin page loads, so every click gets immediate feedback. */
export default function AdminLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-live="polite">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-navy" />
        <div className="h-4 w-80 max-w-full rounded bg-navy/70" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="admin-card h-28" />
        ))}
      </div>
      <div className="admin-card h-64" />
    </div>
  );
}
