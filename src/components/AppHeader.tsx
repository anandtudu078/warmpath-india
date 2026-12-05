import Link from "next/link";
import { Sprout } from "lucide-react";
import { AuthControl } from "@/components/AuthControl";
import { HeaderActions } from "@/components/HeaderActions";
import { ThemeToggle } from "@/components/ThemeToggle";

export function AppHeader({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-3 px-3 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-2.5" aria-label="WarmPath home">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-900 text-white">
            <Sprout size={21} />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-950">warmpath</span>
        </Link>
        <nav className="flex min-w-0 items-center justify-end gap-2 sm:gap-5" aria-label="Main navigation">
          <Link href={isSignedIn ? "/profile" : "/onboarding"} className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 lg:inline">
            Your story
          </Link>
          <Link href="/contacts" className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 lg:inline">
            Connections
          </Link>
          {isSignedIn && (
            <Link href="/review" className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 lg:inline">
              Review drafts
            </Link>
          )}
          {isSignedIn && (
            <Link href="/pipeline" className="hidden whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 lg:inline">
              Pipeline
            </Link>
          )}
          {isSignedIn ? (
            <HeaderActions />
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle />
              <AuthControl isSignedIn={false} />
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}