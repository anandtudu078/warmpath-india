import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft, FileUser } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { authOptions } from "@/lib/auth";
import { parseProfileTraits } from "@/lib/profile-traits";
import { prisma } from "@/lib/prisma";
import { ProfileEditor } from "@/app/profile/ProfileEditor";
import { DatabaseStatusNotice } from "@/components/DatabaseStatusNotice";

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-[#f7f8f6]" />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  await connection();
  const session = await getServerSession(authOptions);
  const profileResult = session?.user?.id
    ? await prisma.userProfile.findUnique({
        where: { userId: session.user.id },
        select: { bio: true, resumeFileName: true, resumeText: true, extractedTraits: true },
      }).then((profile) => ({ profile, databaseUnavailable: false })).catch(() => ({ profile: null, databaseUnavailable: true }))
    : { profile: null, databaseUnavailable: false };

  return (
    <div className="min-h-screen">
      <AppHeader isSignedIn={Boolean(session?.user)} />
      <main className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-12 lg:px-12 lg:py-16">
        <Link href="/contacts" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-emerald-900">
          <ArrowLeft size={16} /> Back to connections
        </Link>
        {session?.user && profileResult.databaseUnavailable && <DatabaseStatusNotice />}
        <div className="mb-9 mt-8 max-w-3xl">
          <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">
            <FileUser size={16} /> Your profile
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">Make your story sound like you.</h1>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Correct your background signals any time. Saved changes are used immediately to rank your connections and personalize drafts.
          </p>
        </div>

        {session?.user ? (
          <ProfileEditor
            initialProfile={profileResult.profile
              ? {
                  bio: profileResult.profile.bio ?? "",
                  resumeFileName: profileResult.profile.resumeFileName,
                  resumeText: profileResult.profile.resumeText,
                  traits: parseProfileTraits(profileResult.profile.extractedTraits),
                }
              : null}
          />
        ) : (
          <section className="max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
            <h2 className="text-xl font-semibold text-slate-950">Sign in to edit your profile</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Your resume and extracted background are private to your account.</p>
            <div className="mt-6"><AuthControl isSignedIn={false} /></div>
          </section>
        )}
      </main>
    </div>
  );
}