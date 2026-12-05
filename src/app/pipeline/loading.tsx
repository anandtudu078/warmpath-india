export default function PipelineLoading() {
  return (
    <div role="status" aria-label="Loading outreach pipeline" className="min-h-screen animate-pulse bg-[#f7f8f6]">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <main className="mx-auto max-w-7xl px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="mt-7 space-y-4">
          <div className="h-4 w-48 rounded bg-emerald-100" />
          <div className="h-10 w-full max-w-3xl rounded bg-slate-200" />
          <div className="h-5 w-full max-w-2xl rounded bg-slate-100" />
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="min-h-64 rounded-3xl border border-slate-200 bg-white p-5">
              <div className="mb-5 h-5 w-28 rounded bg-slate-200" />
              <div className="space-y-3">
                <div className="h-24 rounded-2xl bg-slate-100" />
                <div className="h-24 rounded-2xl bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}