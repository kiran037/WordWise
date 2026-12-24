export default function Loading() {
  return (
    <main className="mx-auto max-w-5xl animate-pulse space-y-6 px-6 py-12" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-64 rounded-lg bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-muted" />
    </main>
  );
}
