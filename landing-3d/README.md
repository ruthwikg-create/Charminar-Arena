# Charminar Arena — Animated 3D Single-Page Website

Standalone React + Vite + TypeScript + Three.js landing page for **Charminar Arena**, a Hyderabad-based esports and gaming arena styled like a high-energy tournament broadcast over a heritage backdrop.

## File Structure

```text
landing-3d/
├── index.html                        # Anton & Inter Google Fonts, preload, skip link
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts                    # Three.js manual chunk split
├── vercel.json                       # Vite preset + immutable image caching + headers
├── public/
│   ├── favicon.webp
│   └── images/
│       ├── charminar-logo.webp       # Uploaded gold Charminar emblem (transparent WebP)
│       ├── hero-charminar-dusk.webp  # Original dusk heritage hero photograph
│       ├── gallery-arena-stage.webp  # Original Deccan-arch esports stage photo
│       ├── gallery-squad-art.webp    # Original South Asian esports team art
│       ├── gallery-broadcast-desk.webp
│       ├── gallery-lan-stations.webp
│       └── gallery-trophy.webp
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── vite-env.d.ts
    ├── styles/global.css             # Palette, Anton/Inter typography, animations, responsive grids
    ├── data/arena.ts                 # Pillars, events calendar, gallery items, arena specs
    ├── hooks/
    │   ├── useInView.ts              # Scroll-triggered fade/slide reveal hook
    │   └── useReducedMotion.ts       # Live prefers-reduced-motion listener
    └── components/
        ├── Navbar.tsx                # Sticky blurred header + mobile drawer + 3D emblem
        ├── Hero.tsx                  # Full-screen hero, halftone, particles, 3D monument
        ├── CharminarLogo3D.tsx       # Three.js glossy 24k gold 4-minaret monument + CSS fallback
        ├── LogoBadge3D.tsx           # Multi-layer CSS 3D extruded gold logo (nav + fallback)
        ├── BroadcastParticles.tsx    # Floating gold/orange/purple ember canvas
        ├── BroadcastSlash.tsx        # Diagonal gold-orange-purple broadcast divider
        ├── AboutSection.tsx          # Compete, Community, Create cards + specs strip
        ├── EventsSection.tsx         # Tournament calendar with purple date badges & filters
        ├── GallerySection.tsx        # Lazy-loaded WebP grid + orange hover border
        ├── Lightbox.tsx              # Keyboard-accessible full-screen image lightbox
        ├── ContactSection.tsx        # Validated form with success confirmation state
        └── Footer.tsx                # Centered 3D emblem, social links, copyright 2027
```

## Local Development

```bash
cd landing-3d
npm install
npm run dev
```

To type-check and build for production:

```bash
npm run build
npm run preview
```

## Deploy on Vercel

1. Push the repository to GitHub (or GitLab / Bitbucket).
2. In the Vercel dashboard, click **Add New Project** and import the repository.
3. Set **Root Directory** to `landing-3d`.
4. Confirm **Framework Preset** is **Vite**, **Build Command** is `npm run build`, and **Output Directory** is `dist` (automatically detected from `vercel.json`).
5. Click **Deploy** — Vercel builds and serves the static bundle over its global CDN.

Or deploy directly via CLI:

```bash
cd landing-3d
npx vercel --prod
```
