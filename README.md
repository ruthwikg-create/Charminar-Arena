# Charminar Arena

An esports tournament platform built for players near **Hyderabad** covering **BGMI**, **Call of Duty: Mobile**, **Free Fire MAX**, and **Farlight 84**. Season 1 runs with free entry (`entry_fee = 0`; no payment flows built).

> **Important:** Right now the app runs cleanly in **Sample Preview mode** because your cloud keys (Clerk, Supabase, Resend, encryption key) have not been added yet. Public pages show clearly marked sample tournaments and profiles. Sign-in, live registrations, encrypted room passwords, contact writes, and the Admin panel activate strictly after you configure the keys below.

---

## Quick Local Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### Generate your Room Encryption Key

Run this command once and paste the printed string into `ROOM_SECRET_ENCRYPTION_KEY` in both `.env.local` and Vercel:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Keep this key private and backed up securely. If you lose it, previously saved room passwords cannot be decrypted.

---

## Click-by-Click Setup Guide (No Coding Required)

### 1. Supabase (Database & Image Storage)
1. Go to [supabase.com](https://supabase.com) and click **Start your project** → **New project**.
2. Choose region **South Asia (Mumbai)** for lowest latency in Hyderabad. Set a strong database password and save it in a password manager.
3. Wait ~2 minutes for provisioning.
4. Click **SQL Editor** in the left menu → **New query**.
5. Open `supabase/migrations/0001_init.sql`, copy everything, paste it into the editor, and click **Run**.
6. *(Optional for test data)* Open `supabase/migrations/0002_seed_sample.sql`, copy everything, paste, and click **Run**. Remember to delete sample rows (`DELETE FROM <table> WHERE is_sample = true;`) before going live!
7. Click **Storage** → **New bucket** → name it `arena-media` → toggle **Public bucket** ON → **Save**. (Uploads are restricted to authenticated admins and magic-byte validated PNG/JPEG/WebP ≤5 MB.)
8. Click **Project Settings** → **API**:
   - Copy **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - Copy **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Copy **service_role secret** key → `SUPABASE_SERVICE_ROLE_KEY` *(never expose this publicly or start it with `NEXT_PUBLIC_`)*

### 2. Clerk (Login, Email Verification & Admin MFA)
1. Go to [clerk.com](https://clerk.com) → **Create application** → name it `Charminar Arena`.
2. Enable **Email** (and optional **Google** OAuth).
3. Go to **User & Authentication** → **Email, Phone, Username**:
   - Enable **Verify at sign-up** (Email verification code/link) — **mandatory**.
4. Go to **User & Authentication** → **Multi-factor**:
   - Enable **Authenticator app (TOTP)** and/or **SMS/Email MFA** for admin accounts.
5. Sign in once on your site after deploying, open **Users** in Clerk Dashboard, click your user → copy your **User ID** (`user_...`) → add it to `ADMIN_CLERK_USER_IDS` (and/or add `{"role": "admin"}` inside **Public metadata** → **Save**).
6. Go to **Webhooks** → **Add Endpoint**:
   - URL: `https://YOUR-DOMAIN.com/api/webhooks/clerk`
   - Subscribe to: `user.created`, `user.updated`, `user.deleted`
   - Copy the **Signing Secret** (`whsec_...`) → `CLERK_WEBHOOK_SIGNING_SECRET`.
7. Go to **API Keys**:
   - Copy **Publishable key** (`pk_live_...` for production) → `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - Copy **Secret key** (`sk_live_...` for production) → `CLERK_SECRET_KEY`

### 3. Resend (Emails)
1. Go to [resend.com](https://resend.com) → **Domains** → **Add Domain** (e.g., `charminararena.in`).
2. Copy the DNS records (TXT/MX/CNAME) shown by Resend into Cloudflare DNS.
3. Wait until Resend shows **Verified**.
4. Go to **API Keys** → **Create API Key** → copy to `RESEND_API_KEY`.
5. Set `RESEND_FROM_EMAIL=Charminar Arena <noreply@YOUR-DOMAIN.com>`.

### 4. GitHub & Vercel Deployment
1. Create a **private** GitHub repository named `charminar-arena`.
2. Push this folder:
   ```bash
   git remote add origin https://github.com/YOUR-USERNAME/charminar-arena.git
   git push -u origin main
   ```
3. Go to [vercel.com](https://vercel.com) → **Add New Project** → import `charminar-arena`.
4. Under **Environment Variables**, paste every key from `.env.example` (never upload `.env.local` to GitHub). Set `NEXT_PUBLIC_SITE_URL=https://YOUR-DOMAIN.com`.
5. Click **Deploy**.

### 5. Cloudflare DNS ("DNS Only")
1. Add your domain in [dash.cloudflare.com](https://dash.cloudflare.com) and update your registrar's nameservers to Cloudflare's.
2. In Vercel → **Project Settings** → **Domains**, add your domain (e.g. `charminararena.in` and `www.charminararena.in`).
3. In Cloudflare → **DNS** → **Records**, add the exact `A` and `CNAME` records Vercel gives you.
4. Set the orange cloud toggle to **Grey Cloud ("DNS only")** on Vercel records so Vercel's TLS certificates, Clerk cookies, and Next.js edge headers work without double-proxy issues.
5. Add Resend's verification DNS records (also **DNS only**).

### 6. Optional: Licensed Ambient Music
1. Download a royalty-free, commercially licensed dark synth / atmospheric loop MP3 (check its license allows commercial websites).
2. Save it to `public/audio/arena-ambient.mp3`.
3. Record its title, creator, and license link inside `CREDITS.md`.
4. Music starts muted by default and unlocks strictly after the player taps the music button.

### 7. Optional: Upstash Redis (Rate Limiting)
Without Upstash, serverless rate limiting runs inside your Supabase PostgreSQL `rate_limit_buckets` table via `consume_rate_limit()`. For higher traffic, create a free Redis database at [upstash.com](https://upstash.com) and paste `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.

---

## Scripts & Quality Checks

| Command | Description |
| --- | --- |
| `npm run dev` | Start local development server |
| `npm run build` | Build production bundle |
| `npm run start` | Serve production build |
| `npm run db:validate` | Validate all 18 SQL tables, RLS enforcement, and DB constraints |
| `npm run typecheck` | Run strict TypeScript checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint checks |
| `npm run format:check` | Check Prettier formatting |
| `npm run test` | Run Vitest unit & security API tests |
| `npm run test:e2e` | Run Playwright E2E tests (desktop + mobile) |

---

## Honest List of Limitations & Not-Yet-Verified Items

See `SECURITY_AUDIT.md` for full security verification status. Summary:
- **Cloud-dependent flows not live-tested yet**: Because Clerk, Supabase, Resend, and `ROOM_SECRET_ENCRYPTION_KEY` credentials are not supplied in this workspace, live end-to-end DB registration concurrency, webhook deliveries, Supabase Storage uploads, encrypted room decryption against a real Postgres row, and Resend email delivery could not be live-tested.
- **External security scanners not installed on this Windows host**: `gitleaks`, `semgrep`, and Docker/OWASP ZAP are not installed in this environment (see `SECURITY_AUDIT.md`). Run them before public launch.
- **Ambient music track not bundled**: Slot ready at `public/audio/arena-ambient.mp3`.
- **Visual reference screenshots were not attached**: Design rhythm follows the specified palette, typography, Charminar arch frames, diagonal-cut buttons, and original SVG logo.
