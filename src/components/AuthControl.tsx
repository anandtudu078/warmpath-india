"use client";

import { useRef, useState } from "react";
import { signIn, signOut } from "next-auth/react";

export function AuthControl({ isSignedIn, prominent = false, buttonLabel }: { isSignedIn: boolean; prominent?: boolean; buttonLabel?: string }) {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const signInStarted = useRef(false);

  const handleGoogleSignIn = () => {
    if (signInStarted.current) {
      return;
    }

    signInStarted.current = true;
    setIsSigningIn(true);
    void signIn("google", { callbackUrl: "/onboarding" }).catch(() => {
      signInStarted.current = false;
      setIsSigningIn(false);
    });
  };

  return isSignedIn ? (
    <button
      type="button"
      onClick={() => void signOut({ callbackUrl: "/" })}
      className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
    >
      Sign out
    </button>
  ) : (
    <button
      type="button"
      onClick={handleGoogleSignIn}
      disabled={isSigningIn}
      aria-busy={isSigningIn}
      className={`rounded-full bg-emerald-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-70 ${prominent ? "h-12 px-6 text-base shadow-lg shadow-emerald-950/10" : ""}`}
    >
      {isSigningIn ? "Signing in..." : buttonLabel ?? (prominent ? "Sign in with Google" : "Sign in")}
    </button>
  );
}