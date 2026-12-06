import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowDown, ArrowRight, EyeOff, MailCheck, ShieldCheck } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { LandingValueFlow, OutreachMarquee } from "@/app/LandingValueFlow";
import { LandingWalkthrough } from "@/app/LandingWalkthrough";
import { LandingSteps } from "@/app/LandingSteps";
import { authOptions } from "@/lib/auth";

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
    <div className="landing-page min-h-screen">
      <AppHeader isSignedIn={Boolean(session?.user)} />
      <main className="mx-auto max-w-7xl scroll-smooth px-6 sm:px-10 lg:px-12">
        <section aria-labelledby="hero-heading" className="landing-hero-section grid items-center gap-12 pt-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10 lg:pt-20">
          <div className="max-w-2xl">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white px-4 py-2 text-sm font-medium text-emerald-900 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Better conversations start with what you already share
            </p>
            <h1 id="hero-heading" className="text-4xl font-semibold leading-[1.08] tracking-[-0.055em] text-slate-950 sm:text-5xl lg:text-[3.65rem]">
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

        <section id="how-it-works" aria-labelledby="how-it-works-heading" className="landing-how-section scroll-mt-24 border-t border-slate-200 pt-12 sm:pt-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-800">A simpler way forward</p>
              <h2 id="how-it-works-heading" className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight text-slate-950">A clear path from your story to a real conversation.</h2>
            </div>
            <Link href="/onboarding" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900 hover:text-emerald-700">
              Find your connections <ArrowRight size={16} />
            </Link>
          </div>
          <LandingWalkthrough />
          <LandingSteps />
        </section>
      </main>
      <footer className="landing-footer mt-16 border-t border-slate-200/80">
        <div className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-14 lg:px-12">
          <section aria-labelledby="trust-heading">
            <div className="landing-trust-strip" aria-label="WarmPath principles">
              <span><ShieldCheck size={16} aria-hidden="true" />Human-approved drafts</span>
              <span><MailCheck size={16} aria-hidden="true" />Your own Gmail</span>
              <span><EyeOff size={16} aria-hidden="true" />Zero tracking pixels</span>
            </div>
            <div className="landing-final-cta-card">
              <div>
                <p className="landing-final-cta-eyebrow">A thoughtful first step</p>
                <h2 id="trust-heading">Make your next move a warmer one.</h2>
                <p>Bring your story. Find the overlap. Start a conversation that sounds like you.</p>
              </div>
              {session?.user ? (
                <Link href="/contacts" className="landing-final-cta-button">
                  Open WarmPath <ArrowRight size={17} aria-hidden="true" />
                </Link>
              ) : <AuthControl isSignedIn={false} prominent buttonLabel="Get Started with Google" />}
            </div>
          </section>
          <div className="landing-footer-bottom">
            <span>WarmPath India</span>
            <nav aria-label="Legal" className="flex items-center gap-5">
              <Link href="/privacy" className="transition hover:text-emerald-900">Privacy</Link>
              <Link href="/terms" className="transition hover:text-emerald-900">Terms</Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
