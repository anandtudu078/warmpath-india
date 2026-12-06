export default function ProfileLoading() {
  return (
    <div role="status" aria-label="Loading your profile" className="min-h-screen animate-pulse bg-[#f7f8f6]">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <main className="mx-auto max-w-7xl px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="mt-8 space-y-4">
          <div className="h-4 w-36 rounded bg-emerald-100" />
          <div className="h-10 w-full max-w-2xl rounded bg-slate-200" />
          <div className="h-5 w-full max-w-3xl rounded bg-slate-100" />
        </div>
        <div className="mt-9 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="h-96 rounded-3xl border border-slate-200 bg-white" />
          <div className="h-72 rounded-3xl border border-slate-200 bg-white" />
        </div>
      </main>
    </div>
  );
}