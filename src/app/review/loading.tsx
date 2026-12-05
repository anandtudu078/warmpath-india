export default function ReviewLoading() {
  return (
    <div role="status" aria-label="Loading review queue" className="min-h-screen animate-pulse bg-[#f7f8f6]">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <main className="mx-auto max-w-5xl px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="mt-7 space-y-4">
          <div className="h-4 w-44 rounded bg-emerald-100" />
          <div className="h-10 w-full max-w-xl rounded bg-slate-200" />
          <div className="h-5 w-full max-w-2xl rounded bg-slate-100" />
        </div>
        <div className="mt-10 space-y-5">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-64 rounded-3xl border border-slate-200 bg-white" />
          ))}
        </div>
      </main>
    </div>
  );
}