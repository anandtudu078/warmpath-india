import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowDown, ArrowRight, Compass, HeartHandshake, Sparkles } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { LandingValueFlow, OutreachMarquee } from "@/app/LandingValueFlow";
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
      <main className="mx-auto max-w-7xl px-6 pb-20 pt-12 sm:px-10 lg:px-12 lg:pt-20">
        <section className="grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10">
          <div className="max-w-2xl">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white px-4 py-2 text-sm font-medium text-emerald-900 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Better conversations start with what you already share
            </p>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-[-0.055em] text-slate-950 sm:text-5xl lg:text-[3.65rem]">
              Turn your resume into warm conversations with{" "}
              <span className="sr-only">Founders, Hiring Managers, Alumni, or CTOs</span>
              <span className="role-window text-emerald-800" aria-hidden="true">
                <span className="role-window-track">
                  <span>Founders.</span>
                  <span>Hiring Managers.</span>
                  <span>Alumni.</span>
                  <span>CTOs.</span>
                  <span>Founders.</span>
                </span>
              </span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
              Stop sending ignored cold blasts. WarmPath matches your background to the right decision-makers, drafts grounded outreach you approve, and tracks replies to booked calls.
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
              <a href="#how-it-works" className="inline-flex h-12 items-center gap-2 rounded-full border border-slate-300 px-5 text-sm font-semibold text-slate-700 transition hover:border-emerald-700 hover:text-emerald-900">
                See how it works <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
            <p className="mt-4 text-xs text-slate-500">Private by design · You review every draft before it goes out</p>
          </div>

          <LandingValueFlow />
        </section>

        <OutreachMarquee />

        <section id="how-it-works" className="mt-24 scroll-mt-24 border-t border-slate-200 pt-10">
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
