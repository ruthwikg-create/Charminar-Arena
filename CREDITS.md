# CREDITS.md — Libraries, Assets & Licences

## Runtime & Development Dependencies

Every installed package's licence was checked from its `node_modules/<pkg>/package.json`.

| Package | Version | Licence | Purpose |
| --- | --- | --- | --- |
| `next` | 16.5.3 | MIT | App Router full-stack framework |
| `react` / `react-dom` | 19.3.1 | MIT | UI runtime |
| `@clerk/nextjs` | 7.15.3 | MIT | Authentication & session management |
| `@supabase/supabase-js` | 2.121.0 | MIT | PostgreSQL client, RLS & Storage |
| `resend` | 6.50.0 | MIT | Transactional tournament emails |
| `svix` | 2.11.2 | MIT | Clerk webhook signature verification |
| `zod` | 4.6.7 | MIT | Server-side schema validation |
| `react-hook-form` / `@hookform/resolvers` | 7.94.0 / 7.0.24 | MIT | Form helpers (available for complex forms) |
| `tailwindcss` / `@tailwindcss/postcss` | 4.3.5 | MIT | Utility-first styling system |
| `clsx` / `tailwind-merge` | 2.1.1 / 3.7.3 | MIT | Class name merging |
| `class-variance-authority` | 0.7.1 | Apache-2.0 | UI button/variant definitions |
| `@radix-ui/react-slot`, `react-dialog`, `react-tabs` | 1.5.4 / 1.3.6 / 1.2.6 | MIT | Accessible shadcn-style UI primitives |
| `lucide-react` | 1.94.0 | ISC | Crisp vector UI icons |
| `three` | 0.187.0 | MIT | WebGL 3D engine |
| `@react-three/fiber` | 9.8.2 | MIT | React renderer for Three.js |
| `@react-three/drei` | 10.7.9 | MIT | R3F helpers (Float, Sparkles, Html) |
| `@react-three/postprocessing` | 3.2.2 | MIT | Bloom & Vignette postprocessing |
| `postprocessing` | 6.39.6 | Zlib | Postprocessing pipeline |
| `@react-three/rapier` | 2.2.0 | MIT* | Physics engine for arena shards (*omitted in `package.json`; MIT per upstream `pmndrs/react-three-rapier`) |
| `detect-gpu` | 5.0.70 | MIT | Automatic GPU tier & Lite mode selection |
| `zustand` | 5.1.0 | MIT | Persistent client UI/3D/audio preferences |
| `camera-controls` | 3.1.2 | MIT | Smooth camera stop transitions |
| `@theatre/core` | 0.7.2 | Apache-2.0 | Camera intro sequence keyframes |
| `gsap` / `@gsap/react` | 3.15.1 / 2.1.2 | GSAP Standard License | Scroll/title stagger animations (free under [gsap.com/standard-license](https://gsap.com/standard-license)) |
| `motion` | 15.0.3 | MIT | Page transitions & podium reveal |
| `lenis` | 1.3.32 | MIT | Smooth scrolling (respects reduced motion) |
| `@tsparticles/react` / `@tsparticles/slim` | 4.6.0 | MIT | Embers backdrop for Lite / 2D mode |
| `canvas-confetti` | 1.9.4 | ISC | Registration confirmation confetti |
| `lottie-web` | 5.13.0 | MIT | Procedural emblem vector animation |
| `howler` | 2.2.4 | MIT | Looping ambient audio slot controller |
| `tone` | 15.1.22 | MIT | Synthesised Web Audio interface SFX |
| `typescript` | 5.9.3 | Apache-2.0 | Strict type checking |
| `eslint` / `eslint-config-next` | 9.39.5 / 16.5.3 | MIT | Static linting |
| `prettier` | 3.10.3 | MIT | Formatting |
| `vitest` | 5.1.2 | MIT | Unit & API security tests |
| `@playwright/test` | 1.66.1 | Apache-2.0 | End-to-end browser tests |

## Fonts
- **Monocraft** (v4.2.1, Idrees Hassan — [github.com/IdreesInc/Monocraft](https://github.com/IdreesInc/Monocraft)) — SIL Open Font License 1.1 (`public/fonts/Monocraft-LICENSE.txt`). Unmodified Regular (400), SemiBold (600), Bold (700), and Black (900) TTF weights bundled in `src/app/fonts/` via `next/font/local`. Minecraft-inspired pixel typeface with 1,475 glyphs including `₹`, `•`, `·`, `—`, `©`, and `→`.
- Cursive player signature fonts (Great Vibes, Dancing Script, Sacramento, Allura, Parisienne, Pinyon Script, Satisfy, Yellowtail, Pacifico, Caveat) — Google Fonts (SIL Open Font License 1.1).

## Original Character & Key Art Assets
All character illustrations below are 100% original cel-shaded anime key art created specifically for Charminar Arena — zero publisher characters, skins, trademarks, or logos, cleared for commercial platform use under the Charminar Arena repository terms (and replaceable anytime in Admin → Banners / Games):

| File | Role | Dimensions | Origin & Licence |
| --- | --- | --- | --- |
| `public/art/char-bgmi.jpg` / `public/art/char-bgmi.webp` | Original BGMI tactical strategist character (hero slide & game card) | 1344×756 (16:9) | Original AI-generated cel-shaded illustration authored for Charminar Arena (commercial-use safe; no third-party IP/characters/logos) |
| `public/art/char-codm.jpg` / `public/art/char-codm.webp` | Original COD:M close-quarters esports operator character (hero slide & game card) | 1344×756 (16:9) | Original AI-generated cel-shaded illustration authored for Charminar Arena (commercial-use safe; no third-party IP/characters/logos) |
| `public/art/char-ffmax.jpg` / `public/art/char-ffmax.webp` | Original Free Fire MAX street-runner champion character (hero slide & game card) | 1344×756 (16:9) | Original AI-generated cel-shaded illustration authored for Charminar Arena (commercial-use safe; no third-party IP/characters/logos) |
| `public/art/char-fl84.jpg` / `public/art/char-fl84.webp` | Original Farlight 84 jetpack scout character (hero slide & game card) | 1344×756 (16:9) | Original AI-generated cel-shaded illustration authored for Charminar Arena (commercial-use safe; no third-party IP/characters/logos) |

## Technique References & Agent Skills

### `sanidhyy/game-website` (MIT License)
Animation techniques only (clip-path hero reveal, word-split scroll title, pointer perspective tilt cards, pinned story layout, dual-label button hover, and scroll-aware header) were studied from `https://github.com/sanidhyy/game-website` and re-implemented originally in Next.js components for Charminar Arena. Zero images, videos, audio, logos, copy, or Zentry-style branding were reused.

```text
MIT License

Copyright (c) 2024 Sanidhya Kumar Verma

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### `sickn33/agentic-awesome-skills` (Release `v18.8.0`, audited subset)
Installed 6 `safe` skills only (no code executed from skill text): `gpt-taste`, `review-animations`, `design-taste-frontend`, `wcag-audit-patterns`, `frontend-lighthouse`, `web-security-testing`.

## Visual Assets
- `public/logo.svg` — Original SVG artwork authored in this repository.
- `public/logos/bgmi.png` — Official Battlegrounds Mobile India wordmark from Wikimedia Commons (`File:Battlegrounds Mobile India, BGMI LOGO white - 1082x360.png`). Trademark of KRAFTON, Inc.; used strictly for nominative identification.
- `public/logos/cod-mobile.svg` — Call of Duty: Mobile logo from Wikimedia Commons (`File:Call of Duty Mobile 2023 logo.svg`), recolored to ivory for dark backgrounds. Trademark of Activision Publishing, Inc.; used strictly for nominative identification.
- `public/logos/free-fire-max.svg` — Free Fire logo from English Wikipedia (`File:Free Fire New Logo.svg`), ivory fill added for dark backgrounds. Trademark of Garena; used strictly for nominative identification.
- `public/logos/farlight-84.svg` — Clean placeholder wordmark SVG (no open-repo official vector located; replace with official Farlight Games press-kit logo if desired). Trademark of Farlight Games / Lilith Games.
- `public/art/hero-squad.jpg`, `public/art/arena-bg.jpg`, `public/art/card-bgmi.jpg`, `public/art/card-codm.jpg`, `public/art/card-ffmax.jpg`, `public/art/card-fl84.jpg` — Original AI-generated cel-shaded esports key art created specifically for Charminar Arena (zero publisher characters, skins, trademarks, or logos).
- `public/gallery/*.svg` — Original procedural SVG posters authored in this repository.
- 3D Charminar monument, minarets, championship trophy, anime fighters, and plasma blades — 100% original procedural Three.js geometry authored in `src/components/three/charminar-scene.tsx`. Zero ripped models, publisher characters, skins, or logos.

## Audio Assets
- Interface sound effects (`hover`, `click`, `navigate`, `success`, `error`) are synthesized dynamically in the browser via **Tone.js**.
- **Ambient Music Slot (not bundled)**: Place a commercially licensed MP3 track at `public/audio/arena-ambient.mp3` (for example, a royalty-free dark synth / atmospheric loop from Pixabay Audio, FreePD CC0, or Uppbeat with a commercial license). Record the track title, artist, and license URL here once added.
