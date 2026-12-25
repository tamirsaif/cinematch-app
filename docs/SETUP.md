# Setting up CineMatch

For local development, create **Supabase** and **TMDB** accounts. Copy `.env.example`
to `.env.local` once and enter credentials only in the local copy. Skip section 3
for email/password authentication. GitHub and Vercel are only needed for the deployment
workflow in section 5.

## 1. TMDB

1. Create an account at themoviedb.org → Settings → API → request an API key
   (choose "Developer", non-commercial).
2. Copy the **API Read Access Token** (the long one starting with `eyJ`) into
   `TMDB_READ_ACCESS_TOKEN`.

## 2. Supabase

1. Create a project (pick a region near you; save the database password).
2. **Project Settings → API**: copy the Project URL → `NEXT_PUBLIC_SUPABASE_URL`, the
   `anon` / publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the `service_role` /
   secret key → `SUPABASE_SERVICE_ROLE_KEY`.
3. Open **Connect** in the development project. Copy both Supabase pooler URLs into
   `.env.local`. Keep the supplied host and username. Replace the password placeholder
   with the database password, percent-encoding special characters in the password only.
   - `DATABASE_URL` uses the **transaction pooler** (port **6543**) for app queries.
     To match the deployment described in `HANDOFF.md`, append `?pgbouncer=true`.
     If the URL already has query parameters, append `&pgbouncer=true` instead.
   - `DIRECT_URL` uses the **session pooler** (port **5432**) for Prisma migrations
     and the seed script. Both fall back to `DATABASE_URL` if this variable is absent.
     Set both explicitly and verify the project reference before either command writes data.
4. **Authentication → URL Configuration**:
   - Site URL: use `http://localhost:3000` for local development or the deployed URL for production. Match `NEXT_PUBLIC_SITE_URL` to that environment.
   - Redirect URLs: allow `http://localhost:3000/**` for development. Add the production
     domain for deployment and only trusted preview URLs if needed.
5. **Authentication → Email templates** (recommended, so links work when opened on a
   different device): in "Confirm signup" replace the link with
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/onboarding`
   and in "Reset password" with
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`.
   (The default templates also work via `/auth/callback`, but only in the same browser.)
6. "Confirm email" should stay **on** (Authentication → Sign In / Providers → Email).

## 3. Google sign-in (optional, can be done later)

Leave `NEXT_PUBLIC_GOOGLE_SIGN_IN` unset or `false` to keep the button hidden.

1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID →
   Web application.
2. Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
   (Supabase shows the exact value on the Google provider page).
3. Paste the client ID and secret into Supabase → Authentication → Sign In / Providers
   → Google, and enable it. Keep these credentials in Supabase.
4. Set `NEXT_PUBLIC_GOOGLE_SIGN_IN="true"` in `.env.local` and restart the development
   server. For deployment, set the flag in Vercel and rebuild.

## 4. Local development

```bash
cp -n .env.example .env.local   # preserves existing settings
npm ci
npm run db:deploy               # apply migrations to Supabase
npm run db:seed                 # optional: ~150 films and 12 demo users (takes ~1 min)
npm run dev                     # http://localhost:3000
```

Tests use in-process Postgres (PGlite) and need no accounts. The CI command
`npm test -- --maxWorkers=2 --hookTimeout=60000` allows time for database setup on
shared runners.

## 5. Deploy on Vercel

1. Push the repo to GitHub, then on vercel.com → Add New → Project → import it.
2. In Project → Settings → Environment Variables, set the app values for each environment.
   Use the production site URL for Production and separate development credentials for previews.
   Keep `DIRECT_URL` local for manual migrations. Set `CRON_SECRET` for cache pruning
   and enable the Google flag only after configuring the provider.
3. Deploy. Migrations are not run on deploy on purpose (a bad migration shouldn't ship
   silently): run `npm run db:deploy` locally against the production database when the
   schema changes.

### Release checks

- Run lint, type checking and the test suite. Run `npm run build` from a machine that
  can download the Prisma schema engine and the Fraunces and Inter files from Google
  Fonts. Next.js fetches the fonts while compiling the production build.
- Confirm the Vercel environment has the pooled database URL and the intended Supabase
  project, TMDB token and public site URL. Keep database credentials, the Supabase
  service-role key, the TMDB token and `CRON_SECRET` server-side. Use separate development
  or preview credentials when testing user flows.
- Check that `/api/health` returns HTTP 200, then smoke-test sign-in, a film detail and
  recommendations on the target environment. Verify the scheduled call in Vercel
  logs. A regular health response confirms the database connection, while cache
  pruning requires the authenticated cron request.

## Keeping the demo awake

Free Supabase projects pause after about a week without activity. `vercel.json` calls
`/api/health` daily, which counts as activity. If the project paused anyway, restore it
from the Supabase dashboard; pages show a friendly error until then.
