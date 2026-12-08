import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { MailX } from "lucide-react";
import { readUnsubscribeToken } from "@/lib/unsubscribe-token";
import { UnsubscribeForm } from "@/app/unsubscribe/UnsubscribeForm";

export const metadata: Metadata = {
  title: "Unsubscribe · WarmPath India",
  robots: { index: false, follow: false },
};

function readToken(value: string | string[] | undefined) {
  if (typeof value !== "string" || !value) return null;
  try {
    return readUnsubscribeToken(value);
  } catch {
    return null;
  }
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-900">
        <MailX size={24} />
      </span>
      {children}
      <p className="mt-8 text-xs leading-5 text-slate-500">
        WarmPath helps people send thoughtful, low-volume professional outreach. Opt-outs are honored immediately.
      </p>
    </section>
  );
}

async function UnsubscribeContent({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  await connection();
  const query = await searchParams;
  const token = typeof query.token === "string" ? query.token : "";
  const payload = readToken(query.token);

  return (
    <Card>
      {payload ? (
        <>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">Stop emails to this address?</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Confirm below and <strong className="text-slate-900">{payload.email}</strong> will be added to a do-not-contact list.
            This sender will not be able to email this address from WarmPath again. You do not need an account to opt out.
          </p>
          <UnsubscribeForm token={token} email={payload.email} />
        </>
      ) : (
        <>
          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">This link is not valid.</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            The unsubscribe link may be incomplete or altered. If you keep receiving unwanted email, reply to the sender and ask
            them to remove you.
          </p>
          <p className="mt-6 text-sm">
            <Link href="/privacy" className="font-semibold text-emerald-900 underline underline-offset-4">Read the privacy policy</Link>
          </p>
        </>
      )}
    </Card>
  );
}

export default function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-4 py-16 sm:px-8">
      <Suspense fallback={<Card><p className="mt-5 text-sm text-slate-600">Checking this unsubscribe link…</p></Card>}>
        <UnsubscribeContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
