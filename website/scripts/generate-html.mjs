// Generates the static HTML shells for the Vite MPA build.
// Run from website/:  node scripts/generate-html.mjs
import {mkdir, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const siteUrl = 'https://pocket-ai-w3id0a.freebuff.site';
const ogImage = `${siteUrl}/og-image.png`;

const pages = [
  {
    key: 'home',
    out: 'index.html',
    path: '/',
    title: 'POCKET AI — Your AI. Your device. Your control.',
    description:
      'POCKET AI is a private-first AI workspace for Android. Local GGUF models, agents, source-grounded research, voice, documents, Git and workflows. Download the signed APK for free.',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'POCKET AI',
      operatingSystem: 'Android 7.0+',
      applicationCategory: 'UtilitiesApplication',
      softwareVersion: '1.0.0',
      fileSize: '130779810',
      downloadUrl:
        'https://github.com/dewijs1509/pocket-ai/releases/download/v1.0.0/POCKET-AI-1.0.0-arm64-v8a.apk',
      installUrl: `${siteUrl}/download`,
      license: 'https://opensource.org/license/mit',
      offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'},
      description:
        'A private-first AI workspace for Android with local GGUF models, agents, research, voice, documents, Git and workflow automation.',
    },
  },
  {
    key: 'features',
    out: 'features/index.html',
    path: '/features',
    title: 'Features — POCKET AI for Android',
    description:
      'Explore all nine POCKET AI tools: local AI chat, GGUF model import, Agent Studio, Research Studio, Voice Studio, Document Center, Git Studio, workflows and private local processing.',
  },
  {
    key: 'download',
    out: 'download/index.html',
    path: '/download',
    title: 'Download POCKET AI 1.0.0 for Android — Signed APK',
    description:
      'Download the release-signed POCKET AI 1.0.0 APK for Android (arm64-v8a, 124.7 MB). SHA-256 checksum, install steps, compatibility and verification details.',
  },
  {
    key: 'changelog',
    out: 'changelog/index.html',
    path: '/changelog',
    title: 'Changelog — POCKET AI',
    description:
      'POCKET AI version history. Read what changed, what was fixed and the honest limits of the first public Android release, version 1.0.0.',
  },
  {
    key: 'documentation',
    out: 'documentation/index.html',
    path: '/documentation',
    title: 'Documentation — POCKET AI',
    description:
      'User documentation for POCKET AI 1.0.0: install, GGUF model import, chat modes, agents, local research, Whisper voice, documents, Git Studio, workflows, PIN lock and troubleshooting.',
  },
  {
    key: 'privacy',
    out: 'privacy/index.html',
    path: '/privacy',
    title: 'Privacy policy — POCKET AI',
    description:
      'How POCKET AI handles your data: local storage, every network path, Android permissions, the website, retention, export, wipe and security measures.',
  },
  {
    key: 'about',
    out: 'about/index.html',
    path: '/about',
    title: 'About — POCKET AI',
    description:
      'POCKET AI is an independent, open-source, Android-first AI workspace built on PocketPal AI. Read why it exists, what it believes and how it works.',
  },
  {
    key: 'not-found',
    out: '404.html',
    path: '/404.html',
    title: 'Page not found — POCKET AI',
    description: 'The page you requested does not exist on the POCKET AI website.',
    noindex: true,
  },
];

const esc = value =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const html = page => {
  const canonical = page.noindex ? '' : `${siteUrl}${page.path}`;
  const url = canonical || `${siteUrl}${page.path}`;
  return `<!doctype html>
<html lang="en" data-page="${esc(page.key)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.description)}" />
    <meta name="theme-color" content="#050507" />
    <meta name="color-scheme" content="dark" />
    <meta name="application-name" content="POCKET AI" />
    <meta name="author" content="POCKET AI" />
    ${
      page.noindex
        ? '<meta name="robots" content="noindex, follow" />'
        : `<meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${esc(canonical)}" />`
    }

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="POCKET AI" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(ogImage)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="POCKET AI — Your AI. Your device. Your control. Android release 1.0.0." />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(page.title)}" />
    <meta name="twitter:description" content="${esc(page.description)}" />
    <meta name="twitter:image" content="${esc(ogImage)}" />
    <meta name="twitter:image:alt" content="POCKET AI — Your AI. Your device. Your control." />

    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
    <link rel="icon" href="/favicon-16.png" sizes="16x16" type="image/png" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <style>
      html { background: #050507; color-scheme: dark; }
    </style>
    ${
      page.jsonLd
        ? `<script type="application/ld+json">${JSON.stringify(page.jsonLd).replace(/</g, '\\u003c')}</script>`
        : ''
    }
  </head>
  <body>
    <div id="root"></div>
    <noscript>
      <div style="max-width: 640px; margin: 15vh auto; padding: 0 24px; color: #f2f0f8; font-family: system-ui, sans-serif; line-height: 1.6">
        <h1 style="font-size: 2rem; letter-spacing: -0.04em">POCKET AI</h1>
        <p>This website needs JavaScript for the full experience. You can still download the Android app directly from GitHub Releases:</p>
        <p><a style="color: #c4b5fd" href="https://github.com/dewijs1509/pocket-ai/releases/download/v1.0.0/POCKET-AI-1.0.0-arm64-v8a.apk">Download POCKET AI 1.0.0 for Android (arm64-v8a APK)</a></p>
        <p><a style="color: #c4b5fd" href="https://github.com/dewijs1509/pocket-ai/releases/tag/v1.0.0">Release notes and SHA-256 checksum</a></p>
      </div>
    </noscript>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;
};

for (const page of pages) {
  const target = join(root, page.out);
  await mkdir(dirname(target), {recursive: true});
  await writeFile(target, html(page), 'utf8');
  console.log('wrote', page.out);
}
