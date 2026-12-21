# DECISIONS.md — Charminar Arena Engineering & Design Choices

Because no design reference screenshots were attached in the workspace, and no external cloud keys were provided yet, the following practical architectural and visual decisions were made to ship the complete, runnable platform in one continuous pass.

## 1. Visual Identity & Layout Rhythm
- **Palette**: Night `#0D0B14`, Ivory `#E9DFC8`, Lac Red `#D7263D`, Teal `#12A594`, Brass `#C59B45`.
- **Typography**: `Dela Gothic One` for aggressive display headings and `Barlow` for clean body/table legibility, loaded via `next/font/google`.
- **Motifs**: Pointed Charminar Deccan arch frames (`charminar-arch`), diagonal chamfer cuts (`chamfer` / `chamfer-sm`), thin brass hairlines, generous vertical spacing.
- **Logo**: Original inline/static SVG emblem (`public/logo.svg`) depicting four minarets, central pointed arch, lac-red glow core, and brass diamond — zero third-party artwork copied.
- **Editorial Layout**: Aggressive minimal hero floating over the persistent 3D Charminar arch, followed by high-contrast card grids, tables, and sharp divider rhythm.

## 2. Package Compatibility & Selective Installation
- **Three.js pinned to `0.187.0`** (`@types/three@0.187.0`) because `postprocessing@6.39.6` specifies peer `three >= 0.168.0 < 0.188.0`.
- **TypeScript pinned to `5.9.3`** and **ESLint pinned to `9.x`** to satisfy `eslint-config-next@16.5.3` peer compatibility without `--legacy-peer-deps`.
- **Clerk v7 compatibility**: Used `useAuth()` inside `SiteHeader` client subcomponents rather than removed `<SignedIn>` / `<SignedOut>` exports. Used Next.js 16 `src/proxy.ts` convention.
- **No `glTF-Transform` / `gltfjsx` runtime dependency**: All 3D architecture (Charminar, four minarets, championship trophy, cel-shaded anime fighters, plasma blades) and gallery posters are generated procedurally from code — zero unverified or ripped 3D models, smaller bundle size, instant loading. Add `@gltf-transform/cli` later only if importing external `.glb` assets.
- **No `react-bits` / `magicui` copy-paste bloat**: Implemented dedicated clean custom components (`TiltCard`, `ArchFrame`, `Chamfer Button`, `LottieEmblem`, `LiteEmbersBackdrop`) keeping only dependencies that perform clear runtime jobs.
- **No raw HTML rendering (`DOMPurify` unnecessary)**: Built `SafeMarkdown` as a pure React tokenizer/renderer with zero `dangerouslySetInnerHTML`.
- **No `react-hook-form` forced over simple forms**: Installed per requirement; core registration/contact/admin forms use lightweight controlled React state paired with strict server-side **Zod** validation so bundles remain small and server validation is always authoritative.

## 3. 3D World & Low-End Device Performance
- **Persistent Canvas** (`ArenaCanvas`) mounted once in `src/app/layout.tsx`, dynamically imported (`ssr: false`) behind a WebGL ErrorBoundary.
- **Route-to-Camera Stops**: Every URL maps to a unique `CAMERA_STOPS` coordinate in `src/components/three/camera-rig.ts`. Scroll shifts camera elevation/orbit on the Home route; mouse moves subtle parallax; clicking a minaret routes directly to `/tournaments?game=<slug>`.
- **Automatic Quality Tiers**: `detect-gpu` picks `low` / `medium` / `high` (auto-enabling Lite Mode at tier 0). Users can toggle **Lite Mode** anytime from the header (persisted in `localStorage`).
- **Admin stays 2D**: `/admin` disables the 3D WebGL canvas automatically so mobile admin workflows remain fast and battery-friendly.
- **Reduced Motion**: `prefers-reduced-motion` disables Lenis smooth scroll, GSAP intro animations, Lottie looping, confetti bursts, and particle loops.

## 4. Database, Auth, Privacy & Room Password Encryption
- **Separate `match_room_secrets` table**: Encrypted room IDs and passwords (`AES-256-GCM`, random 12-byte IV, `v1:<iv>:<tag>:<ct>`) live in a dedicated table with **zero** public/authenticated RLS policies so even accidental `SELECT *` on `matches` can never leak credentials.
- **DB-enforced Slot Caps & Anti-Duplicates**: `register_team_atomic()` locks the tournament row (`FOR UPDATE`), checks status/time/minor-consent/member-count, and inserts into `registrations` + `registration_players`. Partial unique indexes block duplicate active `player_id` or `lower(in_game_id)` per tournament. A `BEFORE INSERT OR UPDATE` trigger also enforces `max_slots`.
- **Server-only Admin Checks Returning 404**: `/admin` page and `/api/admin/**` routes call `requireAdminOrNotFound()` / `requireAdminActor()`, returning HTTP **404** (never 403) to visitors and non-admin players.
- **Graceful Sample Preview Fallback**: When Supabase/Clerk keys are unset in `.env.local`, public catalog pages load clearly-labeled sample data (`is_sample: true`) with a visible `SampleBanner`. Admin, registration mutations, room passwords, and contact writes remain strictly disabled (no fake auth, no fake admin bypass).
- **Rate Limiting**: Multi-tier serverless-safe limiter: (1) Upstash Redis REST if configured, (2) Supabase PostgreSQL `consume_rate_limit()` RPC bucket when Supabase is configured, (3) process memory fallback strictly for local dev without external storage.
- **India Time (IST)**: All displayed dates use `Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata" })`.

## 5. Audio Design
- Synthesized UI SFX (hover, click, navigate, success, error) powered by **Tone.js**, unlocked strictly after the first user gesture.
- Separate Music & SFX mute controls persisted per device.
- Ambient music slot points to `/public/audio/arena-ambient.mp3` via **Howler.js** and fails quietly until you drop in a commercially licensed track.

## 6. Pending User-Only Inputs
- Real Clerk keys + webhook secret + admin email verification/MFA setup.
- Real Supabase project + SQL migration execution + `arena-media` Storage bucket.
- `ROOM_SECRET_ENCRYPTION_KEY` (32-byte random base64).
- Resend verified domain + API key.
- Optional Upstash Redis REST credentials (otherwise Supabase RPC handles rate limiting).
- Optional licensed ambient music file at `public/audio/arena-ambient.mp3`.
