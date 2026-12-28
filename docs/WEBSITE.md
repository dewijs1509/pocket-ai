# POCKET AI — Website

The public website is a premium, dark, multi-page marketing and documentation
site for POCKET AI. It is live at:

**https://pocket-ai-w3id0a.freebuff.site**

Preview environment:
`https://pocket-ai-w3id0a-preview.freebuff.site`.

## 1. Goals and design direction

- **Premium AI × dark technology × minimalism × cinematic.** Deep black and
  charcoal surfaces, subtle violet and blue light accents, glass-like cards,
  fine borders, strong typographic hierarchy and restrained motion.
- **Own identity.** The design takes inspiration from the quality bar of
  Apple, Linear, Vercel, Raycast, Nothing and OpenAI without copying any of
  them. Brand assets, the POCKET mark and the layout are original.
- **Truthful product presentation.** Every product screen is a real screenshot
  from the Android app. There are no invented features, fake download counters,
  reviews, user numbers or fake buttons. Limits are stated in the same voice
  as the features (for example the “What we do not claim” section).
- **Mobile first quality.** The layout is fully responsive; the mobile menu,
  readable type and horizontal overflow were tested at 390 px and 380 px.

### Visual system

- **Type:** Instrument Sans (UI/body), Instrument Serif (display italic
  accents), JetBrains Mono (labels, code, checksums). All fonts are self-hosted
  through `@fontsource` packages.
- **Colour:** near-black background (`#050506`-range), charcoal panels, white
  primary text, muted grey secondary text, violet `#8b7cf6`-range and soft blue
  accents, emerald status dots.
- **Motion:** Framer Motion for entrance reveals, staggered cards, a tabbed
  product tour and subtle hover states. Motion respects `prefers-reduced-motion`.
- **Components:** sticky glass header with desktop nav and mobile sheet,
  cinematic hero with device mockup, bento feature grid, product showcase tabs,
  principles list, download panel with checksum copy, docs/privacy layout with
  sticky table of contents, footer with real links.

## 2. Stack

| Layer | Technology |
| --- | --- |
| Build | Vite 8 (multi-page app, static build) |
| UI | React 19, TypeScript 5.9 |
| Styling | Tailwind CSS v4 plus a custom `styles.css` design system |
| Motion | Framer Motion |
| Icons | Lucide React |
| Fonts | Fontsource (self-hosted, no Google Fonts request) |
| Edge | Cloudflare Worker (`website/worker.mjs`) via Freebuff Sites |
| Brand renders | Node + Sharp + SVG scripts (`render-brand.mjs`, `og-image.svg`) |

All dependencies are free and open source. No paid component library is used.

## 3. Pages and routes

| Route | Page | Purpose |
| --- | --- | --- |
| `/` | Home | Hero, features bento, real product tour, principles, download CTA |
| `/features` | Features | Complete feature catalogue with honest limits |
| `/download` | Download | Version, size, ABI, SHA-256, signature, install and verify steps |
| `/changelog` | Changelog | 1.0.0 release notes and boundaries |
| `/documentation` | Documentation | User guide: install, models, chat, agents, research, voice, documents, Git, workflows, privacy, troubleshooting |
| `/privacy` | Privacy | Privacy policy and permissions |
| `/about` | About | What POCKET AI is, its foundation and principles |
| any unknown path | 404 | Branded not-found page, served with HTTP 404 |

Clean URLs are canonical: `/features`, not `/features/` or `/features.html`.
The Worker answers `/features/` and `/index.html` with a 301 redirect to the
clean URL.

## 4. Source layout

```text
website/
├── index.html, features/index.html, download/index.html, ...  # generated HTML entries
├── scripts/generate-html.mjs    # writes the HTML files with per-page SEO metadata
├── scripts/render-brand.mjs     # renders favicons, app icons, OG image from SVG
├── scripts/og-image.svg         # OG image source (1200 × 630)
├── scripts/dev-worker.mjs       # local server that runs the built Worker + assets
├── src/main.tsx                 # picks the page from <html data-page>
├── src/App.tsx                  # layout, header/footer, page switch
├── src/pages/*.tsx              # Home, Features, Download, Changelog, Documentation, Privacy, About, NotFound
├── src/components/              # SiteHeader, SiteFooter, PageHero, BentoGrid, Showcase, DownloadPanel, Reveal, CopyButton, Logo, FeatureVisual, ...
├── src/data/release.ts          # single source of truth for release facts
├── src/data/features.ts         # feature catalogue data
├── src/styles.css               # design system
├── public/                      # favicons, icons, og-image.png, robots.txt, sitemap.xml, site.webmanifest, screenshots/*.webp
├── worker.mjs                   # Cloudflare Worker (routing, redirects, headers, CSP, caching, 404)
├── deploy.json                  # Freebuff Sites deployment manifest
├── SITE_ID                      # Freebuff Sites site id
└── dist/                        # build output (git-ignored)
```

### Release data

`website/src/data/release.ts` holds every release fact shown on the site:
version, build, release date, minimum Android, ABI, APK size, byte count,
SHA-256, download URLs, GitHub links and the source archive URL. Never hard-code
a different checksum or download URL in a page; update this file and rebuild.

### HTML and SEO

`scripts/generate-html.mjs` writes the static HTML entry for every page. Each
page gets its own `<title>`, meta description, canonical URL, Open Graph and
Twitter metadata, theme colour, favicons, manifest and JSON-LD where relevant.
The home page uses `SoftwareApplication` structured data without invented
ratings or download counts. `public/sitemap.xml` lists all seven canonical
routes on `https://pocket-ai-w3id0a.freebuff.site`; `public/robots.txt`
references the sitemap. `og-image.png` is 1200 × 630 and uses the real APK facts.

### Screenshots

`public/screenshots/*.webp` are real Android emulator screenshots of POCKET AI
1.0.0 (model centre, research, Git studio, workflows, PIN lock). They are
compressed to WebP and shown inside phone mockups. Do not add rendered or
AI-generated images that pretend to be the product.

## 5. Build and local preview

Requirements: Node 20+ (tested on Node 24) and Corepack.

```bash
cd website
corepack yarn install --frozen-lockfile
corepack yarn build          # tsc --noEmit && vite build -> website/dist
node scripts/generate-html.mjs   # only needed after editing page metadata
```

`yarn build` runs TypeScript and the Vite multi-page build (roughly 1–3
seconds, ~2 MB of `dist` including screenshots and OG image). Brand assets can
be regenerated with `node scripts/render-brand.mjs` when fonts and Sharp are
available.

Local servers:

```bash
node scripts/dev-worker.mjs 3000   # Worker parity on http://localhost:3000
corepack yarn dev                  # Vite dev server
corepack yarn preview              # static preview of dist on port 4173
```

`dev-worker.mjs` serves `dist/` the same way the deployed Worker does, so clean
URLs, 301 redirects and the 404 page can be checked locally.

## 6. Worker behaviour

`worker.mjs` is a module Worker that handles every request:

- Serves clean page routes from `dist` (`/` → `index.html`, `/features` →
  `features/index.html`, and so on).
- Redirects `/features/` and `/index.html` with HTTP 301 to the clean URL.
- Serves static assets with long-lived immutable caching for hashed `/assets/*`
  files, and sensible cache times for images, screenshots and fonts.
- Returns the branded `404.html` with HTTP 404 for unknown routes and missing
  assets, including `HEAD` requests.
- Adds security headers on every response: Content-Security-Policy,
  `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`
  (camera, microphone, geolocation, payment, USB disabled),
  `Strict-Transport-Security` and `Cache-Control` for HTML.
- Handles `OPTIONS` and `HEAD` correctly.

**Cloudflare Worker Assets note.** With Cloudflare’s auto-trailing-slash HTML
handling, a direct fetch of `/index.html` or `/features/index.html` through the
assets binding answers with a 307 to `/` or `/features/`. `fetchAsset()` follows
that redirect internally (up to four hops) so a visitor to `/features` gets
HTTP 200 and never enters a redirect loop. Keep this logic when editing the
Worker.

The deployed HTML is fully static from the Worker’s point of view. The preview
proxy used during development injects a Cloudflare Insights beacon; the
production Worker does not inject any analytics or third-party script, and the
CSP allows the beacon origin only so preview tooling does not produce console
errors.

## 7. Deployment

The site is hosted on **Freebuff Sites** (Cloudflare Workers Static Assets).

- Site id: `c8d36329-cee5-4650-bc9e-0fde29d62e56` (also in `website/SITE_ID`).
- Manifest: `website/deploy.json` (module type `esm`, entry `worker.mjs`,
  assets from `dist`).
- Preview URL: `https://pocket-ai-w3id0a-preview.freebuff.site`.
- Production URL: `https://pocket-ai-w3id0a.freebuff.site` (published).

Deployment procedure used:

1. `cd website && corepack yarn build`.
2. Deploy the manifest to the **preview** environment with a unique request id.
3. Verify preview: all seven routes return 200, 404 page returns 404, `/features/`
   and `/index.html` return 301, `/site.webmanifest`, `robots.txt`,
   `sitemap.xml`, `og-image.png`, screenshots and hashed assets return 200,
   security headers are present, download link points at the GitHub asset and
   the browser console has no unexpected errors.
4. Deploy the same manifest to **production** and publish production.
5. Verify the production URL with the same checks plus a full APK download
   whose SHA-256 is compared to the release checksum.

`website/deploy.json` uses relative paths for the module and assets. When the
manifest schema or path changes, fix the manifest rather than the Worker.

### Alternative static hosting

The `dist/` folder is plain static HTML, CSS, JS, images and fonts. It can be
hosted on any static host that supports custom 301/404 rules and security
headers (for example Cloudflare Pages or Vercel Free). The Worker in
`website/worker.mjs` contains the routing and header logic for Cloudflare; a
portable static host config would need equivalent `_redirects` / `_headers`
rules. Custom domains are not configured for 1.0.0.

## 8. Quality checks performed

- **Production build:** TypeScript + Vite build passed.
- **Routing:** preview and production both checked with HTTP requests; all
  seven pages 200, unknown paths 404 with the branded page, trailing slash and
  `index.html` 301 to clean URL, manifest/robots/sitemap/OG/image/assets 200.
- **Browser QA (Chromium/Playwright):** desktop (1440 px) and mobile (390 px and
  380 px) viewports; no horizontal overflow on any page; all images load and
  have `alt` text; no empty links or buttons; mobile menu opens, locks scroll
  and navigates; the product tour tab switch loads the real screenshot; all
  pages have a single `h1`; console is free of errors on all pages in
  production.
- **SEO/OG:** per-page titles, descriptions, canonical URLs, Open Graph and
  Twitter cards, JSON-LD without fabricated ratings, sitemap and robots.
- **Accessibility:** semantic landmarks, skip link, focus-visible styles,
  aria labels for icon buttons, keyboard-usable menu and tabs, reduced-motion
  support, colour contrast checked in the visual review.
- **Download:** the home and download page buttons point to the public GitHub
  release asset; a full download from the production page was verified:
  HTTP 200, 130,779,810 bytes, SHA-256
  `58cf737111c5d26a4299408fee32b6acd7e326351c66dc3de76368effb8e9192`.

## 9. Known limits

- The site is in English, matching the public repository and technical docs.
- There is no contact form, newsletter, login or user account on the website;
  contact goes through the GitHub issue tracker.
- No custom domain is configured; the `*.freebuff.site` URL is the public
  production URL.
- APK files (124.7 MiB and 137.5 MiB) are hosted on GitHub Releases rather than
  on the static site because they exceed static-host file limits.
- Download counts, reviews and live user numbers are intentionally absent.
