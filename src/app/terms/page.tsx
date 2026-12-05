import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | WarmPath India",
  description: "Terms for using WarmPath India responsibly.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200/80 bg-white/70">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-6 py-5 sm:px-10">
          <Link href="/" className="font-semibold tracking-tight text-slate-950">WarmPath <span className="text-emerald-800">India</span></Link>
          <Link href="/" className="text-sm text-slate-500 transition hover:text-emerald-900">Back to home</Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-12 sm:px-10 sm:py-16">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-800">Legal</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">Terms of Service</h1>
        <p className="mt-4 text-sm text-slate-500">Last updated: December 2026</p>
        <div className="mt-10 space-y-9 text-sm leading-7 text-slate-600 sm:text-base">
          <section>
            <h2 className="text-xl font-semibold text-slate-900">Use WarmPath responsibly</h2>
            <p className="mt-3">WarmPath helps you identify professional connections and prepare outreach. Use it only for lawful, respectful, and relevant professional communication. Make messages truthful and appropriately personalized, respect recipients’ preferences and opt-out requests, and follow all applicable privacy, anti-spam, marketing, and email-provider rules.</p>
            <p className="mt-3">Do not use WarmPath to send unsolicited bulk messages, spam, deceptive or impersonating communications, harassment, discriminatory content, or messages based on contact information you are not authorized to use. You are responsible for the contacts and content you provide and for deciding whether a recipient should be contacted.</p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900">Review before sending</h2>
            <p className="mt-3">Matching results and AI-generated text are suggestions and may be incomplete, inaccurate, or unsuitable. Review and verify every recipient, shared connection, and message before sending. You are responsible for messages sent using your account and for keeping your sending credentials secure.</p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900">No guarantees or professional advice</h2>
            <p className="mt-3">WarmPath is provided as an aid to professional networking, not as legal, financial, employment, or other professional advice. We do not guarantee that a match is accurate, that a recipient will respond, or that use of the service will lead to an introduction, opportunity, or other outcome.</p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900">Service availability</h2>
            <p className="mt-3">The service and its suggestions are provided on an “as available” basis. We may change, suspend, or discontinue features, and third-party services used for sign-in, AI processing, or email delivery may have their own terms and availability.</p>
          </section>
        </div>
        <nav aria-label="Legal pages" className="mt-12 flex gap-5 border-t border-slate-200 pt-6 text-sm">
          <Link href="/privacy" className="text-slate-500 transition hover:text-emerald-900">Privacy</Link>
          <Link href="/terms" aria-current="page" className="font-medium text-emerald-900">Terms</Link>
        </nav>
      </main>
    </div>
  );
}