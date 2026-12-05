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

## System architecture

- **Web app:** Next.js App Router with server-rendered pages for authenticated data access and client components for contact selection, review, and pipeline interactions.
- **Authentication:** NextAuth v4 with Google OAuth identity sign-in and database-backed user records.
- **Application APIs:** Route handlers protect contact imports, Gemini profile parsing/draft generation, scheduling, sending, and pipeline updates with the signed-in user session. A bearer-protected cron endpoint dispatches due drafts.
- **Data:** Prisma 7 with PostgreSQL (including Supabase-hosted PostgreSQL); user profiles, contacts, drafts, and meeting notes are stored relationally. OAuth and optional SMTP secrets are encrypted before persistence.
- **AI:** `@google/genai` extracts profile traits and writes contextual outreach using `GEMINI_API_KEY` and optional `GEMINI_MODEL`.
- **Delivery and calendar:** Nodemailer sends via Gmail SMTP when configured. Calendar invitations are exported using a Google Calendar compose URL or an `.ics` file, without calendar OAuth access.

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

Copy `.env.example` to `.env` and set `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY`, `GEMINI_API_KEY`, and `CRON_SECRET`. `GEMINI_MODEL` is optional and defaults to `gemini-3.5-flash-lite`. Generate a 32-byte encryption key and strong secrets, for example:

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
