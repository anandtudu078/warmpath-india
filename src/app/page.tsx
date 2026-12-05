import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight, Compass, HeartHandshake, Sparkles } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { ColdWarmSimulator } from "@/app/ColdWarmSimulator";
import { authOptions } from "@/lib/auth";

const steps = [
  {
    number: "01",
    title: "Bring your story",
    description: "Add your resume and a little context about what you are building toward.",
    icon: Sparkles,
  },
  {
    number: "02",
    title: "Find the overlap",
    description: "See people connected to your schools, cities, and professional interests.",
    icon: Compass,
  },
  {
    number: "03",
    title: "Start with warmth",
    description: "Choose the connections that feel relevant and make your next move count.",
    icon: HeartHandshake,
  },
];

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-[#f7f8f6]" />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await connection();
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen">
      <AppHeader isSignedIn={Boolean(session?.user)} />
      <main className="mx-auto max-w-7xl px-6 pb-20 pt-14 sm:px-10 lg:px-12 lg:pt-24">
        <section className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="max-w-2xl">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white px-4 py-2 text-sm font-medium text-emerald-900 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Your next opportunity can start closer than you think
            </p>
            <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-7xl">
              Good work grows through <span className="text-emerald-800">good people.</span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
              WarmPath finds the shared threads between your story and people in
              business, finance, and investing—so reaching out feels a little less cold.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              {session?.user ? (
                <Link
                  href="/onboarding"
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white shadow-lg shadow-emerald-950/10 transition hover:bg-emerald-800"
                >
                  Continue your journey <ArrowRight size={17} />
                </Link>
              ) : <AuthControl isSignedIn={false} prominent />}
              <span className="text-sm text-slate-500">Private by design. Built for real connections.</span>
            </div>
          </div>

          <ColdWarmSimulator />
        </section>

        <section className="mt-24 border-t border-slate-200 pt-10">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-800">A simpler way forward</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">From your background to your next conversation.</h2>
            </div>
            <Link href="/onboarding" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900 hover:text-emerald-700">
              Find your connections <ArrowRight size={16} />
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map(({ number, title, description, icon: Icon }) => (
              <article key={number} className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-400">{number}</span>
                  <Icon size={20} className="text-emerald-800" />
                </div>
                <h3 className="mt-7 text-xl font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="mt-auto border-t border-slate-200/80 bg-white/40">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-5 text-xs text-slate-500 sm:px-10 lg:px-12">
          <span>WarmPath India</span>
          <nav aria-label="Legal" className="flex items-center gap-5">
            <Link href="/privacy" className="transition hover:text-emerald-900">Privacy</Link>
            <Link href="/terms" className="transition hover:text-emerald-900">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
