export default function ContactsLoading() {
  return (
    <div role="status" aria-label="Loading contacts" className="min-h-screen animate-pulse bg-[#f7f8f6]">
      <div className="h-16 border-b border-slate-200 bg-white" />
      <main className="mx-auto max-w-7xl px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
        <div className="mb-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="w-full max-w-2xl space-y-4">
            <div className="h-4 w-40 rounded bg-emerald-100" />
            <div className="h-10 w-full max-w-xl rounded bg-slate-200" />
            <div className="h-5 w-full max-w-2xl rounded bg-slate-100" />
          </div>
          <div className="flex gap-3">
            <div className="h-20 w-32 rounded-2xl bg-white" />
            <div className="h-20 w-32 rounded-2xl bg-white" />
          </div>
        </div>
        <div className="space-y-4">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="h-28 rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      </main>
    </div>
  );
}