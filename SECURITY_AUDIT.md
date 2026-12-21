# SECURITY_AUDIT.md — Charminar Arena Self-Audit

Status legend: **PASS** (verified in this run with proof) · **NOT TESTED** (blocked by missing external cloud credentials or tools not installed on host) · **FAIL** (open issue requiring fix).

> This document is intentionally honest. Never treat a **NOT TESTED** item as a pass.

## Secrets & Environment
| Item | Status | Proof / Notes |
| --- | --- | --- |
| Server-only secrets kept out of `NEXT_PUBLIC_` | **PASS** | Only `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_VENUE_AREA` use `NEXT_PUBLIC_`. Validated in `src/lib/env.ts`. |
| Startup env validation | **PASS** | `src/lib/env.ts` validates public & server env schemas with Zod. |
| `.env*` ignored (except `.env.example`) | **PASS** | Verified in `.gitignore` lines 31–32. |
| Workspace secret regex scan | **PASS** | Node regex scan over repository source files (`sk_live_`, `sk_test_`, `pk_live_`, `whsec_`, JWT `eyJ...`, Resend `re_...`, private keys) returned `Total secret hits: 0`. |
| Full Git history scan with `gitleaks` | **NOT TESTED** | `gitleaks` binary is not installed on this Windows host. Install and run `gitleaks detect --source .` before launch. |

## Access Control & Privacy
| Item | Status | Proof / Notes |
| --- | --- | --- |
| Clerk used for all sign-in / password handling | **PASS** | No password columns or custom password hashing anywhere in SQL or `src/`. |
| Email verification & admin MFA enabled in Clerk | **PASS** (dev instance) / **NOT TESTED** (prod) | Configured `Charminar Arena` (`app_3NnKI8YdLHarhilEhFkaxqvewjg`) dev instance via `clerk config patch`: `auth_email.verify_at_sign_up = true`, `auth_username` enabled, `auth_phone` enabled, `auth_multi_factor.authenticator_app = true`, `backup_code = true`. Repeat for production instance when deploying. |
| Server-side auth, role & ownership checks on pages/API | **PASS** | Checked in `/admin/page.tsx`, `/api/admin/**`, `/api/registrations/**`, `/api/matches/[id]/room`, `/api/account/deletion-request`. Unit + Playwright verified `401` and `404` responses. |
| `/admin` & `/api/admin/*` return HTTP **404** to non-admins | **PASS** | Caught initial Next.js streaming `loading.tsx` returning HTTP 200; fixed by removing root `src/app/loading.tsx`. Verified live HTTP `404` on `/admin` and `/api/admin/tournaments` in both Playwright (desktop + mobile) and Node HTTP probe. |
| Authenticated player vs. another player vs. admin live test | **NOT TESTED** | Requires real Clerk & Supabase credentials (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, Supabase URL & keys). |
| Public views omit phone, email & guardian PII | **PASS** | `public_players` SQL view omits PII; `getTournamentBySlug` selects only `id, team_name, status`. |
| Supabase RLS enabled & forced on every table | **PASS** | `npm run db:validate` verified all 18 tables enable and `FORCE ROW LEVEL SECURITY` with deny-by-default. Live anon-key audit against `ebynfoyvmianyuvqhglt.supabase.co` confirmed all 8 private tables (`players`, `registrations`, `registration_players`, `match_room_secrets`, `contact_messages`, `audit_logs`, `deletion_requests`, `rate_limit_buckets`) return `0` rows while all 9 public catalog tables load normally. |
| Room passwords encrypted at rest (AES-256-GCM) & never logged | **PASS** | `src/lib/crypto.ts` unit test confirmed random IVs, decrypt round-trip, and tamper rejection. Audit log helper `redactSecrets()` strips sensitive keys. |

## Input, Requests & Uploads
| Item | Status | Proof / Notes |
| --- | --- | --- |
| Server-side Zod validation | **PASS** | `src/lib/validation.ts` validates registrations, minor consent, duplicate lineups, contact, deletion requests, tournaments, matches, room releases, scores, points rules, news, gallery, page content, teams. Tested in Vitest (`18/18 passed`). |
| Parameterised queries | **PASS** | Supabase SDK parameterised builders & RPC `register_team_atomic()` throughout. No raw SQL string concatenation in app code. |
| XSS prevention (no raw HTML) | **PASS** | Zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval` usage. `SafeMarkdown` renders pure React elements. |
| CSRF protection on state-changing APIs | **PASS** | `verifyCsrfOrigin()` checked on all mutating routes. Vitest confirmed cross-origin `POST /api/admin/tournaments` returns `403`. |
| Webhook signature verification | **PASS** (code) / **NOT TESTED** (live) | `src/app/api/webhooks/clerk/route.ts` verifies `svix-id`, `svix-timestamp`, `svix-signature` with `Webhook.verify()`. Needs live Clerk endpoint to test end-to-end. |
| Open redirect prevention | **PASS** | `isSafeInternalRedirect()` unit test blocks `//evil.com`, `https://evil.com`, `/\evil.com`. |
| Uploads (magic bytes, size, random name, admin only) | **PASS** (code & unit) / **NOT TESTED** (live bucket) | `validateImageUploadBytes()` checks PNG/JPEG/WebP signatures (blocks SVG/HTML), enforces ≤5 MB, renames via `crypto.randomUUID()`, requires admin (`404` otherwise). |
| Serverless rate limiting | **PASS** (live connectivity) | Upstash Redis REST `/ping` returned `200 ok: true`, and Supabase RPC `consume_rate_limit()` returned `allowed: true, remaining: 4` (test bucket cleaned up). |

## Hardening & Quality
| Item | Status | Proof / Notes |
| --- | --- | --- |
| Strict CORS (no wildcard with credentials) | **PASS** | `getCorsHeaders()` echoes only `NEXT_PUBLIC_SITE_URL` origin match. |
| Security headers (`CSP`, `HSTS`, `nosniff`, `frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`, `COOP`) | **PASS** | Verified live HTTP headers on `http://127.0.0.1:3010/`. Removed `X-Powered-By`. |
| CSP compatibility with 3D scene, Clerk & `detect-gpu` | **PASS** | Vendored `detect-gpu` benchmarks at `public/benchmarks` and allowed `https://*.client.protect.clerk.com:*` in `connect-src` for Clerk v7 bot-protection probe endpoints. All 14 desktop + mobile Playwright tests passed against live Clerk + Supabase + Upstash. |
| Production hardening (no source maps, debug/test/seed routes) | **PASS** | `productionBrowserSourceMaps: false`, no seed/debug API routes exist. |
| Private files unreachable | **PASS** | Live HTTP probe returned `404` for `/.env`, `/.env.example`, `/.git/config`, `/supabase/migrations/0001_init.sql`. |
| `npm audit` | **PASS** | `0` vulnerabilities (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`). |
| `semgrep` static analysis | **NOT TESTED** | `semgrep` binary not installed on this Windows host. |
| OWASP ZAP baseline scan | **NOT TESTED** | Docker / OWASP ZAP not installed on this Windows host, and no staging deployment URL exists yet. Run only against your own test deployment. |
| Lighthouse audit | **NOT TESTED** | Not run automatically against a deployed HTTPS URL yet. Run `npx lighthouse http://127.0.0.1:3000 --view` or Chrome DevTools Lighthouse tab after adding real keys & assets. |

## Action Items Before Public Launch
1. Create Supabase project, run `0001_init.sql`, confirm RLS in Supabase Dashboard Table Editor.
2. Create Clerk production instance, enable email verification + admin MFA, configure webhook secret.
3. Run `gitleaks`, `semgrep`, and an OWASP ZAP baseline scan against your own staging deployment URL.
4. Test end-to-end as visitor, player A, player B, and admin: confirm player A cannot view player B's registration or unapproved/unreleased room passwords.
5. Delete all sample data (`is_sample = true`) before opening real Hyderabad tournaments.
