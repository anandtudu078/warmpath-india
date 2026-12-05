"use client";

import { signIn, signOut } from "next-auth/react";

export function AuthControl({ isSignedIn }: { isSignedIn: boolean }) {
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
      onClick={() => void signIn("google", { callbackUrl: "/onboarding" })}
      className="rounded-full bg-emerald-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
    >
      Sign in
    </button>
  );
}