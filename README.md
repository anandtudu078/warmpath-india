# WarmPath India

**Find the warm path to your next professional conversation.** WarmPath India turns your background into shared-context matches, editable outreach, and a simple relationship tracker.

**Live demo:** [https://warmpath-india.vercel.app](https://warmpath-india.vercel.app)

## Live Demo & Walkthrough

Start at the [WarmPath India homepage](https://warmpath-india.vercel.app) for the interactive product story and workflow overview. The signed-out `/contacts` page shows a curated preview; sign in with Google to use the private profile, matching, review, and pipeline workflow.

The main walkthrough is: **Your story** (`/onboarding` and `/profile`) → **Connections** (`/contacts`) → **Review drafts** (`/review`) → **Pipeline** (`/pipeline`). For a safe test, use Test Mode on `/review`; it is restricted to the signed-in Google account email.

## Core workflow

1. **Add your background.** Sign in with Google, upload a PDF resume (up to 10 MB), and optionally add a bio. The app extracts text locally with `unpdf` and parses traits such as schools, companies, city, skills, industries, interests, roles, and highlights with a deterministic local parser. If `GEMINI_API_KEY` is configured, Gemini can enrich the extracted traits; otherwise local parsing is used.
2. **Find shared context.** `/contacts` ranks the curated directory and available shared or user-added contacts against the saved profile. Signals include school, city, company, role, interests, skills, and industry. Add contacts yourself or import a CSV; ordinary search, filters, matching, and profile previews do not call external discovery services.
3. **Prepare and review outreach.** Generate editable drafts from the selected contact and shared signals using the saved email-template preferences. Draft generation and Day +4/Day +9 follow-up templates do not require Gemini. Review and edit every recipient, subject, and message on `/review` before acting.
4. **Test safely or deliberately send.** Test Mode sends, schedules, or opens a Gmail compose addressed only to your signed-in email. Live Outreach is a separate choice and is accepted only for the selected contact's exact MX-flagged email; the interface asks for confirmation before an external action. **For assignment and product testing, test only to your own address. Never send an unreviewed draft to a real founder or other contact.** The Gmail compose handoff opens a prefilled message but does not send it. Automated delivery is optional and uses Gmail SMTP settings entered in the app; the App Password is encrypted before storage.
5. **Track conversations.** `/pipeline` groups scheduled, sent, replied, and meeting-booked outreach, lets you update stages, and stores meeting notes. Calendar actions create a Google Calendar template link or download an `.ics` file; the app does not request Google Calendar OAuth scopes.

Google sign-in requests only `openid`, `email`, and `profile`. No paid API key is required for the baseline workflow; Google OAuth developer credentials, PostgreSQL, and an encryption key are still needed for a fully persistent local setup. Gemini and authenticated GitHub API access are optional integrations for specific discovery/AI features.

## Optional discovery and ingestion

- `POST /api/contacts/discover` returns ranked email-pattern candidates using MX, limited public-page, and Gravatar signals. It is not a mailbox or deliverability check and does not prove that a person controls an address. The normal Contacts page does not run these checks during browsing or filtering.
- `POST /api/contacts/auto-discover` uses Gemini to plan a small search and then checks public company pages and GitHub data. It requires `GEMINI_API_KEY`; `GITHUB_TOKEN` is optional. Public data, MX records, or inferred address patterns are not proof of identity, consent, or an active mailbox. Partial DNS, site, or GitHub failures can reduce results.
- `npm run db:ingest -- --limit=100` runs the optional database ingestion script using public YC/company and GitHub sources. It writes global directory records and removes unused global `@example.com` demo contacts with no linked drafts before ingesting. Run it only against the intended database; inspect its summary and manually verify any inferred address before outreach.

These optional features make external DNS/HTTPS/API requests only when explicitly invoked. Publicly available information is not consent to contact; respect privacy requests, rate limits, and opt-outs.

## Pages and API routes

- **Pages:** `/`, `/onboarding`, `/profile`, `/contacts`, `/review`, `/pipeline`, `/privacy`, and `/terms`.
- **Authentication and profile:** `/api/auth/[...nextauth]`, `/api/profile` (`GET`/`PATCH`), `/api/profile/parse`, and `/api/profile/optimize`.
- **Contacts and drafts:** `/api/contacts`, `/api/contacts/discover`, `/api/contacts/auto-discover`, `/api/drafts/generate`, `/api/drafts/[id]/follow-ups`, `/api/drafts/[id]/refine`, `/api/drafts/[id]/schedule`, `/api/drafts/[id]/send-now`, `/api/drafts/[id]/open-in-gmail`, and `/api/drafts/templates/apply`.
- **Pipeline and account tools:** `/api/pipeline/[draftId]`, `/api/notifications`, `/api/settings` and its account, sending, past-chat, and export routes, `/api/directory-requests`, and `/api/cron/dispatch`.

## System architecture

- **Web app:** Next.js App Router, React, TypeScript, Tailwind CSS, and Framer Motion.
- **Authentication:** NextAuth v4 with Google identity scopes and JWT sessions; user persistence is best-effort during authentication.
- **Data:** Prisma 7 and PostgreSQL. Profiles, contacts, email drafts, meeting notes, and preferences are modeled in `prisma/schema.prisma`. OAuth tokens and SMTP App Passwords are encrypted with AES-256-GCM before database storage.
- **Drafting and delivery:** Saved editable templates create the initial and follow-up drafts. Gemini is used only by optional AI routes. Gmail SMTP delivery is opt-in; the Google sign-in configuration does not request Gmail sending scopes.
- **Scheduled work:** A trusted external scheduler can call `/api/cron/dispatch` with the configured `CRON_SECRET` to process due scheduled drafts.

## Graceful fallbacks and availability

- The homepage and signed-out Contacts preview use curated local profiles when the database directory is empty or unavailable. Signed-in Contacts can fall back to curated contacts if saved directory reads fail, but persistence actions need PostgreSQL.
- Resume parsing falls back to local deterministic extraction when PDF text extraction or Gemini is unavailable. Parsing can return traits even when the profile cannot be persisted; the response and UI indicate that save status.
- Optional discovery keeps successful public-source results when other lookups fail or are rate-limited. These requests are not part of page loading or ordinary contact interactions.
- Database-backed profile, contact, draft, settings, and pipeline changes require a reachable database and applied migrations. Provider send failures return an error/recovery path; use the Gmail compose handoff or simulate a test rather than treating a failed provider call as a successful send.

## Quick Start / Local Setup

### Requirements

- Node.js 20.9 or newer and npm.
- PostgreSQL (local or hosted).
- A Google OAuth client for sign-in.

### 1. Install dependencies

From the project directory:

```bash
npm ci
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and replace its placeholders locally:

```bash
cp .env.example .env
```

Do not commit `.env` or paste secret values into the README.

Required for the persistent local app:

- `DATABASE_URL` — PostgreSQL connection string used by Prisma.
- `NEXTAUTH_URL` and `NEXTAUTH_SECRET` — local app URL and session secret.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` — Google OAuth client credentials.
- `TOKEN_ENCRYPTION_KEY` — base64-encoded 32-byte key used to encrypt stored OAuth/SMTP credentials.

Optional:

- `GEMINI_API_KEY` — enables Gemini-backed profile enrichment, resume optimization, optional contact discovery, and AI draft refinement. Core template-based draft generation and local profile parsing work without it.
- `GEMINI_MODEL` — optional model override; route defaults may differ by feature.
- `GITHUB_TOKEN` — optional authenticated requests for GitHub discovery and ingestion.
- `CRON_SECRET` — required only when configuring an external scheduler to call `/api/cron/dispatch`.

Generate a fresh random 32-byte base64 key or other strong local secrets; keep the generated values out of version control and use a secret manager for deployments. Register `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI for the local Google OAuth client.

### 3. Generate Prisma client, migrate, and seed

Ensure `DATABASE_URL` points to the intended PostgreSQL database, then run:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

The seed creates 30 fictional demo contacts with `example.com` addresses; they are test data, not real people or deliverable addresses. Seeded directory contacts are shared, while contacts imported or added by a user are private to that account. For production deployments, apply committed migrations with the Prisma deploy workflow rather than using the development migration command.

### 4. Start the app

Development:

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000). To build and serve the production app locally:

```bash
npm run build
npm run start
```

To configure automated scheduled delivery, set `CRON_SECRET` outside the repository and have a trusted scheduler POST to `/api/cron/dispatch` with `Authorization: Bearer <CRON_SECRET>`. SMTP email and a 16-character Gmail App Password are configured inside **Sending Setup**, not in source files or the README. Keep `TOKEN_ENCRYPTION_KEY` stable and backed up securely; changing it prevents previously stored credentials from being decrypted.

## Useful commands

```bash
npm run test:unit
npx tsc --noEmit
npm run lint
npm run build
```

## Privacy and responsible use

Review every generated message and recipient before sending. Test only to your own signed-in address; do not use test workflows to send to real founders. Any real outreach must be individually reviewed, appropriate, and consistent with recipients' preferences and applicable law. Read the [Privacy Policy](https://warmpath-india.vercel.app/privacy) and [Terms of Service](https://warmpath-india.vercel.app/terms).

People shown in the directory can use the **Claim or Remove Profile** form at `/privacy#directory-removal`. Requests are stored for manual review and do not automatically change or remove a listing. Apply database migrations in the deployment before enabling database-backed request handling.
