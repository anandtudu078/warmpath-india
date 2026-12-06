import type { Metadata } from "next";
import Link from "next/link";
import { DirectoryProfileRequestForm } from "@/app/privacy/DirectoryProfileRequestForm";

export const metadata: Metadata = {
  title: "Privacy Policy | WarmPath India",
  description: "Learn how WarmPath India handles your information and account access.",
};

export default function PrivacyPage() {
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
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">Privacy Policy</h1>
        <p className="mt-4 text-sm text-slate-500">Last updated: December 2026</p>
        <div className="mt-10 space-y-9 text-sm leading-7 text-slate-600 sm:text-base">
          <section>
            <h2 className="text-xl font-semibold text-slate-900">Information WarmPath uses</h2>
            <p className="mt-3">WarmPath India uses Google Sign-In only to confirm your identity and obtain your basic account details. Sign-in requests the <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm text-slate-800">openid</code>, <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm text-slate-800">email</code>, and <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm text-slate-800">profile</code> permissions. It does not request access to your Gmail messages or Google Calendar.</p>
            <p className="mt-3">If you choose to use WarmPath, you may provide a resume, biography, professional profile details, contacts, and outreach drafts. Profile information and relevant contact details may be processed by Google Gemini to extract profile traits or help prepare drafts.</p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900">Optional email sending</h2>
            <p className="mt-3">You may optionally connect a Gmail address and App Password to send messages you choose to send through WarmPath. The App Password is encrypted at rest using AES-256-GCM and is used to authenticate email delivery. You can disconnect this sending setup at any time.</p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900">How information is handled</h2>
            <p className="mt-3">We use information to provide WarmPath features, including contact matching and outreach drafting. We do not sell your personal data. We limit use of your information to operating and improving these features and protecting the service.</p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900">Your choices and control</h2>
            <p className="mt-3">You may request deletion of your WarmPath account and associated data at any time by contacting the WarmPath India service operator. If your request concerns a public directory listing, use the <a href="#directory-removal" className="font-medium text-emerald-900 underline decoration-emerald-900/30 underline-offset-4 hover:decoration-emerald-900">claim or removal form below</a>. You can also revoke WarmPath’s Google sign-in access at any time in your <a href="https://myaccount.google.com/connections" className="font-medium text-emerald-900 underline decoration-emerald-900/30 underline-offset-4 hover:decoration-emerald-900">Google Account connections</a>. Revoking Google access prevents future sign-in but does not itself delete information already stored by WarmPath, so submit a separate deletion request if you want that data removed.</p>
          </section>
          <section id="directory-removal" className="directory-request-section">
            <h2 className="text-xl font-semibold text-slate-900">Claim or remove a public directory profile</h2>
            <p className="mt-3">If a public directory entry is yours, submit a claim/correction or removal request here. Your name, reply email, profile link, and note are stored only so the service operator can review the request; listings are not changed automatically.</p>
            <DirectoryProfileRequestForm />
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900">Policy updates</h2>
            <p className="mt-3">We may update this policy as WarmPath changes. The latest version will be available on this page with its updated date.</p>
          </section>
        </div>
        <nav aria-label="Legal pages" className="mt-12 flex gap-5 border-t border-slate-200 pt-6 text-sm">
          <Link href="/privacy" aria-current="page" className="font-medium text-emerald-900">Privacy</Link>
          <Link href="/terms" className="text-slate-500 transition hover:text-emerald-900">Terms</Link>
        </nav>
      </main>
    </div>
  );
}