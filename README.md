# warmpath-india
Zero-API-key founder discovery and personalized cold-outreach engine for Indian startups—extracts CV context, ranks founders by shared background, drafts grounded emails, and tracks outreach.

## Database setup

The application uses PostgreSQL through Prisma (including Supabase-hosted PostgreSQL). Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL connection string. Apply the committed migrations and seed the demo contacts:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

The seed inserts 30 fictional demo contacts with `example.com` email addresses and is safe to rerun. Demo contacts are shared; contacts you add or import are private to your account. Google OAuth tokens are encrypted before being saved in the `accessTokenEncrypted` and `refreshTokenEncrypted` columns.

## Authentication and profile setup

Set the Google OAuth client ID and secret, `NEXTAUTH_SECRET`, `GEMINI_API_KEY`, `TOKEN_ENCRYPTION_KEY`, and `CRON_SECRET` in `.env` (see `.env.example`). Generate a 32-byte token-encryption key with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Configure the Google OAuth consent screen and add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI. Sign-in requests only the standard `openid`, `email`, and `profile` scopes.

Access and refresh tokens are encrypted with AES-256-GCM before being stored. Keep the encryption key stable and back it up securely; changing it makes previously stored tokens unreadable. Sign in, upload a text-based PDF resume (up to 10 MB), and add an optional bio at `/onboarding`; then review ranked matches at `/contacts`.

Add one contact or upload a CSV with `name,email,role,company,location,school,interests,tags` columns on `/contacts`. Select people and generate drafts, then edit and approve them at `/review`. In Sending Setup, users can optionally connect a Gmail address and 16-character App Password; the password is encrypted with `TOKEN_ENCRYPTION_KEY` and sent through Gmail SMTP on port 465. If SMTP is not configured, dispatch falls back to previously authorized Gmail OAuth credentials with send access. Scheduled emails use the browser's local timezone and are dispatched by `POST /api/cron/dispatch` with `Authorization: Bearer <CRON_SECRET>`; configure a trusted scheduler to call this endpoint periodically. `Open in Gmail` opens a prefilled compose window and marks the draft as sent in WarmPath, but the user must complete sending in Gmail; `Send Now` sends immediately through the configured provider. Emails are plain text and include no tracking pixels; the PDF is attached only when its per-draft toggle is enabled for direct sending.

`npm run test:unit` runs the focused matching, CSV import, and scheduling tests.
