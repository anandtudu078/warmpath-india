"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useSession } from "next-auth/react";
import { AuthControl } from "@/components/AuthControl";

export function LandingCta({ placement }: { placement: "hero" | "footer" }) {
  const { data: session } = useSession();

  if (!session?.user) {
    return <AuthControl isSignedIn={false} prominent buttonLabel="Sign in with Google" />;
  }

  return placement === "footer" ? (
    <Link href="/contacts" className="landing-final-cta-button">
      Open App <ArrowRight size={17} aria-hidden="true" />
    </Link>
  ) : (
    <Link
      href="/contacts"
      className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white shadow-lg shadow-emerald-950/10 transition hover:bg-emerald-800"
    >
      Open App <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}