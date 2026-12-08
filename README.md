# WarmPath India

**Proof-first outreach for Indian startup founders, operators, and builders—grounded in verifiable proof-of-work and shared context, not high-volume cold-email templates.**

[Live deployment](https://warmpath-india.vercel.app)

## Workflow & system design

```text
[PDF Resume + GitHub Handle]
              |
              v
1. /onboarding — Deterministic Parser + GitHub REST API (5s timeout)
              |  PostgreSQL + profile localStorage fallback
              v
2. /contacts — Two-Sided Matching Engine + Proof Match scoring
              |
              v
3. /review — Grounded Draft Studio + Attach Live Proof + Mobile Inbox Simulator
              |
              v
4. /pipeline — Closed-Loop Outreach Tracker: outcome + warmth-angle attribution
```

## End-to-end flow

1. **Onboarding (`/onboarding`)** — Add a PDF resume and optionally sync a GitHub username. Resume traits are parsed locally; public repository languages, topics, and project details can become proof signals. If profile persistence is unavailable, profile signals can be retained in browser `localStorage` for the session.
2. **Connections (`/contacts`)** — Rank curated, imported, and user-added contacts against shared schools, locations, skills, industries, interests, and GitHub proof. Search and filtering use the loaded data; external contact discovery is an optional, explicit action.
3. **Review (`/review`)** — Create and edit grounded drafts, attach a relevant live project link, and inspect the mobile inbox preview and deterministic signal checks before acting. Test Mode is restricted to the signed-in account; Live Outreach requires confirmation and an eligible selected contact.
4. **Pipeline (`/pipeline`)** — Track Scheduled, Sent, Replied, and Meeting Booked outcomes, update stages, keep meeting notes, and review the saved shared-context match reason (the outreach warmth angle). **Check for replies** reads sent Gmail threads, records new replies, and cancels any pending follow-up on that thread. Calendar links and `.ics` downloads are available for meetings.

## Key differentiators

- **Proof-of-Work Matching:** Public GitHub repositories, languages, topics, and live project links are matched against contact companies, roles, industries, and stacks.
- **Mobile Founder Inbox Simulator:** A live preview of the subject and first ~110 characters, paired with local deterministic checks for concision, clichés, and relevant context.
- **1-Click Attach Live Proof:** Add a matching repository and URL to the editable draft as a factual project example.
- **Closed-loop reply sync:** Sent Gmail threads are checked for replies, which move a draft to Replied and stop its pending follow-ups automatically.
- **Opt-outs that stick:** Every live email includes a signed unsubscribe link. Opt-outs are stored as a do-not-contact suppression and blocked before any future send.
- **Deliverability guardrails:** Live sends share a per-user daily limit and a short cooldown between messages, while Test Mode is unaffected.
- **Closed-loop outcome and warmth-angle tracking:** Follow outreach from scheduling through replies and meetings while retaining the shared signal that informed the introduction.

## Engineering & frugality

- **Stack:** Next.js App Router, React, TypeScript, Tailwind CSS, Prisma 7, and PostgreSQL (Supabase PostgreSQL in the hosted setup).
- **No paid API dependency for the core workflow.** Gemini-backed enrichment, resume optimization, and selected AI actions are optional and require `GEMINI_API_KEY`; public GitHub access works without `GITHUB_TOKEN`.
- **Bounded external requests:** GitHub profile sync uses a 5-second timeout; optional discovery and AI features have bounded requests and can return partial results.
- **Graceful degradation:** Curated contacts keep browsing available when directory data is unavailable. Profile signals can use a per-user `localStorage` fallback; database-backed contact, draft, and pipeline writes still require PostgreSQL.
- Google sign-in requests identity scopes (`openid`, `email`, `profile`) plus `gmail.metadata` (to detect replies from thread labels) and `gmail.send` (to send from your Gmail account). Optional Gmail SMTP credentials are encrypted before storage; Test Mode targets only the signed-in account.

## Local setup

### Requirements

- Node.js 20.9+ and npm
- PostgreSQL (local or hosted)
- Google OAuth client credentials for sign-in

### Install and configure

```bash
git clone https://github.com/anandtudu078/warmpath-india.git
cd warmpath-india
npm install
```

Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell, or `cp .env.example .env` on macOS/Linux), then set values locally. The required environment variable names for the persistent app are:

- `DATABASE_URL` — PostgreSQL connection string.
- `NEXTAUTH_URL` and `NEXTAUTH_SECRET` — local app URL and session secret.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` — Google OAuth credentials.
- `TOKEN_ENCRYPTION_KEY` — base64-encoded 32-byte key for encrypted credentials.

Optional variables from `.env.example` are `GEMINI_API_KEY`, `GEMINI_MODEL`, `GITHUB_TOKEN`, and `CRON_SECRET`. Register `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI in the Google OAuth client. Keep `.env` and all generated secrets out of version control.

### Prepare the database and run

Point `DATABASE_URL` at the intended database, then:

```bash
npx prisma generate
npx prisma db push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To add the optional 30-contact fictional demo seed, run `npm run db:seed` after `db push`; these `example.com` addresses are test data, not real or deliverable contacts. Other useful scripts are `npm run test:unit`, `npm run lint`, and `npm run build`.

## Responsible use

Review every recipient and message. Use Test Mode only with your own signed-in address; do not send unreviewed drafts to real founders. MX records and public repository data do not establish mailbox ownership or consent. Live emails include an unsubscribe link, and opt-outs are enforced as a do-not-contact suppression across future sends. Read the [Privacy Policy](https://warmpath-india.vercel.app/privacy) and [Terms of Service](https://warmpath-india.vercel.app/terms). Directory subjects can submit a **Claim or Remove Profile** request from `/privacy`; requests are reviewed by the service operator.
