import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight, UsersRound } from "lucide-react";
import { getServerSession } from "next-auth";
import { AppHeader } from "@/components/AppHeader";
import { AuthControl } from "@/components/AuthControl";
import { authOptions } from "@/lib/auth";
import { rankContacts } from "@/lib/contact-matching";
import { parseProfileTraits } from "@/lib/profile-traits";
import { prisma } from "@/lib/prisma";
import { ContactList } from "@/app/contacts/ContactList";

export default function ContactsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-[#f7f8f6]" />}>
      <ContactsContent />
    </Suspense>
  );
}

async function ContactsContent() {
  await connection();
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  const profile = userId
    ? await prisma.userProfile.findUnique({
        where: { userId },
        select: { extractedTraits: true },
      })
    : null;

  if (userId && !profile) {
    return (
      <div className="min-h-screen">
        <AppHeader isSignedIn />
        <main className="mx-auto max-w-4xl px-6 py-20 sm:px-10">
          <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-900">
              <UsersRound size={25} />
            </span>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">First, let’s get to know you.</h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">
              Add your resume and a little context so we can rank connections by what you have in common.
            </p>
            <Link href="/onboarding" className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-900 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800">
              Build your profile <ArrowRight size={16} />
            </Link>
          </section>
        </main>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="min-h-screen">
        <AppHeader isSignedIn={false} />
        <main className="mx-auto max-w-4xl px-6 py-20 sm:px-10">
          <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-900">
              <UsersRound size={25} />
            </span>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">Meet people through what you share.</h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600">Sign in to build your profile and see which contacts have the strongest connection to your background.</p>
            <div className="mt-6"><AuthControl isSignedIn={false} /></div>
          </section>
        </main>
      </div>
    );
  }

  const contacts = await prisma.contact.findMany({
    where: { OR: [{ ownerUserId: null }, { ownerUserId: userId }] },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      company: true,
      location: true,
      school: true,
      interests: true,
      tags: true,
      skills: true,
      industry: true,
    },
  });
  const traits = parseProfileTraits(profile?.extractedTraits);
  const rankedContacts = rankContacts(contacts, traits);
  const topMatches = rankedContacts.filter((contact) => contact.score > 0).length;

  return (
    <div className="min-h-screen">
      <AppHeader isSignedIn />
      <main className="mx-auto max-w-7xl px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
        <div className="mb-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Your connection map</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">People with a little more in common.</h1>
            <p className="mt-4 text-base leading-7 text-slate-600">A thoughtful way to find the shared schools, cities, and interests that can make an introduction feel natural.</p>
          </div>
          <div className="flex gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-2xl font-semibold text-slate-950">{rankedContacts.length}</p>
              <p className="mt-1 text-xs text-slate-500">people to explore</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <p className="text-2xl font-semibold text-emerald-900">{topMatches}</p>
              <p className="mt-1 text-xs text-slate-500">with shared signals</p>
            </div>
          </div>
        </div>

        <ContactList contacts={rankedContacts} />
      </main>
    </div>
  );
}