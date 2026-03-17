"use client";

export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main className="dashboard-shell">
          <section className="glass-card mx-auto flex max-w-3xl flex-col gap-4 p-8">
            <p className="text-sm uppercase tracking-[0.3em] text-stone-500">System error</p>
            <h1 className="text-3xl font-semibold text-stone-900">Operator console unavailable</h1>
            <p className="text-sm leading-6 text-stone-700">
              AI proposes, humans approve. The system stopped before applying any further actions.
            </p>
            <div className="rounded-2xl border border-stone-300 bg-white/80 p-4 text-sm text-stone-700">
              {error.message || "Unexpected error."}
            </div>
            <button
              className="w-fit rounded-xl bg-emerald-800 px-4 py-3 text-sm font-medium text-white"
              onClick={() => reset()}
              type="button"
            >
              Retry
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
