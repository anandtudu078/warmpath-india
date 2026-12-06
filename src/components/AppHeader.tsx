"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Sprout } from "lucide-react";
import { AuthControl } from "@/components/AuthControl";
import { HeaderActions } from "@/components/HeaderActions";
import { ThemeToggle } from "@/components/ThemeToggle";

const appRoutes = new Set(["/onboarding", "/profile", "/contacts", "/review", "/pipeline"]);

export function AppHeader({ isSignedIn: initialIsSignedIn = false }: { isSignedIn?: boolean } = {}) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const isSignedIn = status === "loading" ? initialIsSignedIn : Boolean(session?.user);
  const isLandingPage = pathname === "/";
  const showAppActions = isSignedIn && appRoutes.has(pathname);
  const storyActive = pathname === "/onboarding" || pathname === "/profile";
  const connectionsActive = pathname === "/contacts";
  return (
    <header className="app-header-surface">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-3 px-3 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-2.5" aria-label="WarmPath home">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-900 text-white">
            <Sprout size={21} />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-950">warmpath</span>
        </Link>
        <nav className="flex min-w-0 items-center justify-end gap-2 sm:gap-5" aria-label="Main navigation">
          <Link href={isSignedIn ? "/profile" : "/onboarding"} aria-current={storyActive ? "page" : undefined} className={`app-nav-link whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 ${storyActive ? "is-active" : ""} ${isLandingPage ? "hidden sm:inline" : "hidden lg:inline"}`}>
            Your story
          </Link>
          <Link href="/contacts" aria-current={connectionsActive ? "page" : undefined} className={`app-nav-link whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 ${connectionsActive ? "is-active" : ""} ${isLandingPage ? "hidden sm:inline" : "hidden lg:inline"}`}>
            Connections
          </Link>
          {showAppActions && (
            <Link href="/review" aria-current={pathname === "/review" ? "page" : undefined} className={`app-nav-link hidden whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 lg:inline ${pathname === "/review" ? "is-active" : ""}`}>
              Review drafts
            </Link>
          )}
          {showAppActions && (
            <Link href="/pipeline" aria-current={pathname === "/pipeline" ? "page" : undefined} className={`app-nav-link hidden whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 lg:inline ${pathname === "/pipeline" ? "is-active" : ""}`}>
              Pipeline
            </Link>
          )}
          {showAppActions ? (
            <HeaderActions />
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <ThemeToggle />
              {isLandingPage && isSignedIn ? (
                <Link href="/contacts" className="rounded-full bg-emerald-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800">
                  Open App
                </Link>
              ) : (
                <AuthControl isSignedIn={false} />
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}