# WarmPath India

**Find the warm path to your next professional conversation.** WarmPath India takes a resume-led, network-mapping approach modeled on [mpped.com](https://mpped.com): it finds useful common ground between your background and your contacts, then helps you make considerate, personal introductions.

**Live app:** [https://warmpath-india.vercel.app](https://warmpath-india.vercel.app)

## Product workflow

1. **Bring your story** — Sign in with Google and add a PDF resume and optional bio. Gemini extracts schools, companies, clubs, cities, interests, skills, industries, target roles, and notable highlights.
2. **Find shared context** — WarmPath ranks seeded demo contacts and your private contacts using shared schools, cities, interests, skills, industries, and fuzzy keyword overlap.
3. **Prepare outreach** — Add contacts manually or import a CSV, select promising matches, and generate concise drafts grounded in your profile and verified shared connections.
4. **Review and send** — Edit the recipient and message, review the match context, schedule a send, or send now. Optional Gmail SMTP credentials are encrypted at rest; direct emails are plain text/minimal HTML without tracking pixels.
5. **Follow the conversation** — Use `/pipeline` to track scheduled messages, sent outreach, replies, and booked meetings; save per-contact meeting notes and add coffee chats to Google Calendar or download an `.ics` event.

Google sign-in requests identity scopes only (`openid`, `email`, and `profile`). Calendar events are created with a Google Calendar template link or a local `.ics` download; WarmPath does not request restricted Google Calendar scopes.

## Email Discovery, Verification, Limitations & Scaling Costs

The `/api/contacts/discover` endpoint can generate four common formats for a person and company domain: `first@domain`, `first.last@domain`, `f.last@domain`, and `firstlast@domain`. It ranks those candidates using these public signals. This endpoint is not triggered by page rendering, search/filter changes, profile inspection, or draft preview; the current Contacts UI asks users to enter an email they already have or have independently verified.

1. A DNS MX lookup confirms whether the domain advertises mail servers and labels familiar Google Workspace, Microsoft 365, and Zoho MX hosts; unrecognized valid MX hosts are labeled Custom SMTP.
2. If the domain has a public IPv4 address, the service may fetch `https://domain/` and `https://domain/contact` to see whether the exact candidate is published. Requests use HTTPS, pin to a resolved public IPv4 address (private/reserved addresses are refused), do not follow redirects, send no cookies, allow only text content, cap the response at 128 KiB, and abort after 2.5 seconds.
3. Each candidate gets a Gravatar lookup using its MD5 hash and `?d=404`, with a 2-second timeout. An avatar is only a weak profile signal, not proof the mailbox is active.

The 0–100 confidence score combines the candidate-format prior with MX, exact public-page, and Gravatar signals. It is a ranking aid—not a deliverability guarantee, mailbox check, identity proof, or consent to contact. WarmPath does not send SMTP `VRFY`/`RCPT TO` probes; this endpoint returns candidates only and does not persist or send them.

**Catch-all and serverless limitation:** a catch-all domain accepts mail for both real and nonexistent recipients, so MX and public-page checks cannot distinguish them. Reliable catch-all detection usually needs controlled SMTP dialogue or a provider’s verification API. Serverless platforms commonly block outbound SMTP port 25, and this feature intentionally does not probe recipient mailboxes or attempt to bypass those restrictions. For large-scale verified lists, use a compliant provider API with permission, consent, rate-limit, retention, and opt-out controls; none is bundled here.

**Scaling model (one discovery operation per person):** each operation performs one MX lookup, at most two company-page requests, at most four Gravatar checks, and one app-function invocation. Therefore 1,000 people mean 1,000 MX lookups, up to 2,000 page requests, up to 4,000 Gravatar requests, and 1,000 invocations; 100,000 people mean 100,000, 200,000, 400,000, and 100,000 respectively. External DNS, company websites, and Gravatar have no paid API charge in this implementation; they may rate-limit or change availability.

For a reproducible **marginal compute estimate**, assume one 2 GB Vercel function instance per operation, 2.5 seconds of provisioned lifetime, 100 ms of active CPU, no retries, and Singapore (`sin1`) rates of `$0.160` per CPU-hour, `$0.0133` per GB-hour, and `$0.60` per million invocations. This gives approximately `$0.00002352` per operation: `2 × 2.5/3600 × $0.0133` memory + `0.1/3600 × $0.160` CPU + `$0.60/1,000,000` invocation.

| Volume | Compute estimate | DNS MX | Company pages (max) | Gravatar (max) | Function invocations |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1,000 contacts | `$0.02352` (~`$0.024`) | 1,000 | 2,000 | 4,000 | 1,000 |
| 100,000 contacts | `$2.35167` (~`$2.35`) | 100,000 | 200,000 | 400,000 | 100,000 |

These are modeled marginal function charges, **not a guaranteed invoice**: Vercel Fluid Compute memory is shared across concurrent requests and billed over instance lifetime; actual region, concurrency, retries, function allocation, and timeouts change the result. The estimate excludes the hosting plan/base fee, other app usage, data transfer, and any paid verification vendor. Vercel plan allowances or monthly usage credits may offset metered charges. See the [official Fluid Compute pricing](https://vercel.com/docs/functions/usage-and-pricing) and monitor actual usage before scaling.

## Resume-driven public contact discovery

The `/api/contacts/auto-discover` endpoint uses the signed-in user's saved skills, industries, city, and target roles to ask Gemini for up to six relevant companies, a publicly known leader name and role for each, and two GitHub search keywords. It is not invoked during page loads or ordinary Contacts interactions. Focus-aware GitHub searches use broad `OR` groups (for example, founder, CTO, and engineering terms) with the selected location qualifier. If `GITHUB_TOKEN` is configured, requests use it to raise GitHub API limits; 403/429 responses are treated as partial results rather than failing discovery. GitHub public profile email and matching public `PushEvent` commit-author emails are considered, excluding `@users.noreply.github.com`.

For company domains with valid MX records, the route checks the public home, about, team, contact, and careers pages for non-generic leader emails first. If no suitable leader email is published, it generates common address patterns from the planner's public leader name, checks their Gravatar MD5 signals when available, and saves the best-ranked candidate as `MX Pattern (Verified Domain)`. That label verifies only that the domain advertises MX servers—the individual mailbox and association are inferred, not verified. These contacts are marked **Pattern guess · verify first** and should be manually checked before outreach. Directly published company addresses and GitHub addresses retain `Website` and `GitHub` provenance. The scraper rejects generic inboxes such as `support@` and `noreply@`.

The GitHub public user-search API returns up to eight results per keyword; each result's public profile and public events are checked for a publicly exposed email associated with that account, and the email domain must have valid MX records. GitHub rate limits, DNS failures, and inaccessible public sites may reduce results without discarding successful results from other sources. Discovered contacts are deduplicated and ranked against the saved profile; new records are private to the signed-in user and store their `source` and domain `mxValid` provenance. Existing contacts with the same owner/email are not replaced with scraped profile fields. Review names, addresses, match signals, and consent expectations before any outreach.

**Timeout and public-data limits:** each company-page and GitHub request has a 2.5-second timeout, page/API response bodies are capped, and company HTTPS requests are pinned to public DNS addresses; private or mixed private/public DNS answers and redirects are rejected. Independent company-site and GitHub lookups run concurrently and partial source failures do not discard successful results. Gemini planning and draft requests use a 15-second HTTP timeout with retries disabled; the route advertises a 30-second maximum duration, but the active Vercel plan may impose a lower function limit. DNS failures, GitHub rate limits, slow public sites, or platform timeouts can still make a run partial or fail; use a background job if discovery must reliably outlive a request. Only publicly accessible pages and API fields are used—no sign-in bypass, private repositories, cookies, mailbox probes, or hidden data. Public availability is not consent to contact, email/MX checks do not prove delivery, and this feature is designed for a small one-click discovery run rather than bulk lead harvesting.

## System architecture

- **Web app:** Next.js App Router with server-rendered pages for authenticated data access and client components for contact selection, review, and pipeline interactions.
- **Authentication:** NextAuth v4 with Google OAuth identity sign-in and database-backed user records.
- **Application APIs:** Route handlers protect contact imports, Gemini profile parsing/draft generation, scheduling, sending, and pipeline updates with the signed-in user session. A bearer-protected cron endpoint dispatches due drafts.
- **Data:** Prisma 7 with PostgreSQL (including Supabase-hosted PostgreSQL); user profiles, contacts, drafts, and meeting notes are stored relationally. OAuth and optional SMTP secrets are encrypted before persistence.
- **AI:** `@google/genai` extracts profile traits and writes contextual outreach using `GEMINI_API_KEY` and optional `GEMINI_MODEL`.
- **Delivery and calendar:** Nodemailer sends via Gmail SMTP when configured. Calendar invitations are exported using a Google Calendar compose URL or an `.ics` file, without calendar OAuth access.

## Availability and offline behavior

The public homepage uses curated, email-free company/founder previews during production prerender and a cached database directory at runtime. If PostgreSQL is unreachable, the homepage and Contacts use the same local curated preview set; authenticated workflow pages show a temporary-unavailable notice and render their shell instead of failing the request. Contact search, filters, match ranking, and profile inspection are local operations and do not call MX, Gravatar, company sites, or third-party APIs. Save/import/draft actions are disabled when the Contacts page detects a database outage; contact import, profile reads/updates, and draft creation return controlled service-unavailable responses when their database calls fail. Configure PostgreSQL and apply migrations to enable persistent workflow actions.

## Tech stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, NextAuth, Prisma 7, PostgreSQL, Google Gemini, Nodemailer, and Google Calendar template/ICS exports.

## Local setup

### Requirements

- Node.js 20.9 or newer and npm.
- A PostgreSQL database.
- Google OAuth credentials for sign-in and a Gemini API key for profile parsing and draft generation.

### Install and configure

```bash
cd warmpath-india
npm ci
```

Copy `.env.example` to `.env` and set `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`, `GEMINI_API_KEY`, and `CRON_SECRET`. `GEMINI_MODEL` is optional and defaults to `gemini-3.5-flash-lite`; `GITHUB_TOKEN` is optional and used only to authenticate GitHub discovery API requests. Generate a 32-byte encryption key and strong secrets, for example:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Configure the Google OAuth consent screen and add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI. Sign-in only requests `openid email profile`. To send directly, configure a Gmail App Password in the app’s **Sending Setup**; do not put it in source control or plaintext environment files.

### Database and development server

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The demo seed creates 30 fictional contacts using `example.com` addresses and is safe to rerun. Seeded contacts are shared; imported contacts are private to the importing user.

Scheduled dispatch requires a trusted scheduler to POST to `/api/cron/dispatch` with `Authorization: Bearer <CRON_SECRET>`. Keep the encryption key stable and back it up securely; changing it makes stored OAuth or SMTP credentials unreadable.

## Useful commands

```bash
npm run test:unit
npx tsc --noEmit
npm run lint
npm run build
```

## Privacy and responsible use

Review every generated message and recipient before sending. Use the service for relevant, lawful professional outreach and honor recipients’ preferences and opt-out requests. Read the [Privacy Policy](https://warmpath-india.vercel.app/privacy) and [Terms of Service](https://warmpath-india.vercel.app/terms) for more information.

People shown in the public directory can use the **Claim or Remove Profile** form at `/privacy#directory-removal`. Requests are stored for manual review and do not automatically change or remove a listing; apply pending Prisma migrations with `npm run db:migrate` before enabling the request form in a deployment.
