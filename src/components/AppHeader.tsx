"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Menu, Sprout, X } from "lucide-react";
import { useEffect, useState } from "react";
import { AuthControl } from "@/components/AuthControl";
import { HeaderActions, type TemplatePreviewContact } from "@/components/HeaderActions";
import { ThemeToggle } from "@/components/ThemeToggle";

const appRoutes = new Set(["/onboarding", "/profile", "/contacts", "/review", "/pipeline"]);

export function AppHeader({
  isSignedIn: initialIsSignedIn = false,
  templateContacts,
  senderName,
  senderEmail,
  unsentDraftCount,
}: {
  isSignedIn?: boolean;
  templateContacts?: TemplatePreviewContact[];
  senderName?: string;
  senderEmail?: string;
  unsentDraftCount?: number;
} = {}) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isSignedIn = status === "loading" ? initialIsSignedIn : Boolean(session?.user);
  const isLandingPage = pathname === "/";
  const showAppActions = isSignedIn && appRoutes.has(pathname);
  const storyActive = pathname === "/onboarding" || pathname === "/profile";
  const connectionsActive = pathname === "/contacts";

  useEffect(() => {
    if (!mobileMenuOpen) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileMenuOpen(false);
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [mobileMenuOpen]);

  return (
    <header className={`app-header-surface relative ${isLandingPage ? "landing-header" : ""}`}>
      <div className="landing-header-inner mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-3 px-3 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-2.5" aria-label="WarmPath home">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-emerald-900 text-white">
            <Sprout size={21} />
          </span>
          <span className="text-lg font-semibold tracking-tight text-slate-950">warmpath</span>
        </Link>
        <nav className={`header-desktop-nav min-w-0 items-center justify-end gap-2 sm:gap-5 ${isLandingPage ? "landing-header-nav" : ""}`} aria-label="Main navigation">
          {isLandingPage ? (
            <>
              <Link href="#your-story" className="app-nav-link whitespace-nowrap text-sm font-medium">Your story</Link>
              <Link href="/contacts" className="app-nav-link whitespace-nowrap text-sm font-medium">Connections</Link>
              <Link href="#how-it-works" className="app-nav-link whitespace-nowrap text-sm font-medium">How it works</Link>
              <Link href="#faq" className="app-nav-link whitespace-nowrap text-sm font-medium">FAQ</Link>
            </>
          ) : (
            <>
              <Link href={isSignedIn ? "/profile" : "/onboarding"} aria-current={storyActive ? "page" : undefined} className={`app-nav-link whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 ${storyActive ? "is-active" : ""} hidden lg:inline`}>
                Your story
              </Link>
              <Link href="/contacts" aria-current={connectionsActive ? "page" : undefined} className={`app-nav-link whitespace-nowrap text-sm font-medium text-slate-600 transition hover:text-emerald-900 ${connectionsActive ? "is-active" : ""} hidden lg:inline`}>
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
            </>
          )}
        </nav>
        <button
          type="button"
          className="header-mobile-toggle"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileMenuOpen}
          aria-controls="header-mobile-navigation"
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          {mobileMenuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
        </button>
        {isLandingPage ? (
          <div className="landing-header-actions flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {isSignedIn ? (
              <Link href="/contacts" className="landing-header-cta">Open App</Link>
            ) : (
              <AuthControl isSignedIn={false} buttonLabel="Sign in" />
            )}
          </div>
        ) : showAppActions ? (
          <HeaderActions
            templateContacts={templateContacts}
            senderName={senderName ?? session?.user?.name ?? ""}
            senderEmail={senderEmail ?? session?.user?.email ?? ""}
            displayName={session?.user?.name ?? senderName ?? ""}
            unsentDraftCount={unsentDraftCount}
          />
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <AuthControl isSignedIn={false} />
          </div>
        )}
      </div>
      {mobileMenuOpen && (
        <nav id="header-mobile-navigation" className="mobile-nav-panel" aria-label="Mobile navigation">
          {isLandingPage ? (
            <>
              <Link href="#your-story" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>Your story</Link>
              <Link href="/contacts" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>Connections</Link>
              <Link href="#how-it-works" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>How it works</Link>
              <Link href="#faq" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>FAQ</Link>
            </>
          ) : (
            <>
              <Link href={isSignedIn ? "/profile" : "/onboarding"} className={`mobile-nav-link${storyActive ? " is-active" : ""}`} onClick={() => setMobileMenuOpen(false)}>Your story</Link>
              <Link href="/contacts" className={`mobile-nav-link${connectionsActive ? " is-active" : ""}`} onClick={() => setMobileMenuOpen(false)}>Connections</Link>
              {showAppActions && <Link href="/review" className={`mobile-nav-link${pathname === "/review" ? " is-active" : ""}`} onClick={() => setMobileMenuOpen(false)}>Review drafts</Link>}
              {showAppActions && <Link href="/pipeline" className={`mobile-nav-link${pathname === "/pipeline" ? " is-active" : ""}`} onClick={() => setMobileMenuOpen(false)}>Pipeline</Link>}
            </>
          )}
        </nav>
      )}
    </header>
  );
}