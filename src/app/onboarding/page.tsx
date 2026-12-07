import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowLeft, FileText } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { DatabaseStatusNotice } from "@/components/DatabaseStatusNotice";
import { authOptions } from "@/lib/auth";
import { parseProfileTraits } from "@/lib/profile-traits";
import { profileStorageKey } from "@/lib/profile-local-storage";
import { prisma } from "@/lib/prisma";
import { OnboardingStoryPreview } from "@/app/onboarding/OnboardingStoryPreview";
import { ResumeProfileForm } from "@/app/onboarding/ResumeProfileForm";

export default function OnboardingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-[#f7f8f6]" />}>
      <OnboardingContent />
    </Suspense>
  );
}

async function OnboardingContent() {
  await connection();
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id ?? null;
  const profileResult = userId
    ? await prisma.userProfile.findUnique({
        where: { userId },
        select: { bio: true, resumeFileName: true, extractedTraits: true },
      }).then((profile) => ({ profile, databaseUnavailable: false })).catch(() => ({ profile: null, databaseUnavailable: true }))
    : { profile: null, databaseUnavailable: false };
  const savedTraits = parseProfileTraits(profileResult.profile?.extractedTraits);

  return (
    <div className="min-h-screen">
      <AppHeader isSignedIn={Boolean(session?.user)} />
      <main className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-14">
        {session?.user && profileResult.databaseUnavailable && <DatabaseStatusNotice />}
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-emerald-900">
          <ArrowLeft size={16} /> Back home
        </Link>

        {session?.user ? (
          <>
            <div className="mb-9 mt-8 max-w-2xl">
              <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">
                <FileText size={16} /> Your story, your way
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">
                Let’s find the connections already in your corner.
              </h1>
              <p className="mt-4 text-base leading-7 text-slate-600">
                Share a resume and a little context. We’ll turn it into the signals that make a good introduction feel natural.
              </p>
            </div>
            <ResumeProfileForm
              initialBio={profileResult.profile?.bio ?? ""}
              initialGithubUsername={savedTraits.githubUsername ?? ""}
              initialProofArtifacts={savedTraits.proofArtifacts ?? []}
              initialTraits={profileResult.profile ? savedTraits : null}
              initialResumeFileName={profileResult.profile?.resumeFileName ?? null}
              profileStorageKey={profileStorageKey(userId ?? session.user.email ?? "signed-in")}
            />
          </>
        ) : (
          <section className="onboarding-public-layout mt-8">
            <div className="onboarding-story-column">
              <div>
                <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">
                  <FileText size={16} /> Your story, your way
                </p>
                <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">
                  Let’s find the connections already in your corner.
                </h1>
                <p className="mt-4 text-base leading-7 text-slate-600">
                  Share a resume and a little context. We’ll turn it into the signals that make a good introduction feel natural.
                </p>
              </div>

              <section className="onboarding-signin-card rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
                <h2 className="text-xl font-semibold text-slate-950">Sign in to create your private profile</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">Your resume and extracted background are connected only to your account.</p>
                <div className="mt-6"><AuthControl isSignedIn={false} /></div>
              </section>

              <ul className="onboarding-trust-strip" aria-label="WarmPath privacy and outreach commitments">
                <li><span aria-hidden="true">✓</span>Private to your account</li>
                <li><span aria-hidden="true">✓</span>Edit or optimize anytime</li>
                <li><span aria-hidden="true">✓</span>Zero spam blasts</li>
              </ul>
            </div>

            <OnboardingStoryPreview />
          </section>
        )}
      </main>
    </div>
  );
}