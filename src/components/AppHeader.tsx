import Link from "next/link";
import { Sprout } from "lucide-react";
import { AuthControl } from "@/components/AuthControl";

export function AppHeader({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-6 sm:px-10 lg:px-12">
        <Link href="/" className="flex items-center gap-2.5" aria-label="WarmPath home">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-900 text-white">
            <Sprout size={21} />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-950">warmpath</span>
        </Link>
        <nav className="flex items-center gap-5 sm:gap-8" aria-label="Main navigation">
          <Link href="/onboarding" className="hidden text-sm font-medium text-slate-600 transition hover:text-emerald-900 sm:inline">
            Your story
          </Link>
          <Link href="/contacts" className="hidden text-sm font-medium text-slate-600 transition hover:text-emerald-900 sm:inline">
            Connections
          </Link>
          {isSignedIn && (
            <Link href="/review" className="hidden text-sm font-medium text-slate-600 transition hover:text-emerald-900 sm:inline">
              Review drafts
            </Link>
          )}
          {isSignedIn && (
            <Link href="/pipeline" className="hidden text-sm font-medium text-slate-600 transition hover:text-emerald-900 sm:inline">
              Pipeline
            </Link>
          )}
          <AuthControl isSignedIn={isSignedIn} />
        </nav>
      </div>
    </header>
  );
}