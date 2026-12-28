/**
 * Single source of truth for release information shown on the website.
 * Values are filled from the signed release artifact and the public GitHub
 * release; never invent a download URL, file size or checksum.
 */
export const RELEASE = {
  version: '1.0.0',
  build: '10000',
  base: 'PocketPal AI 1.25.1',
  released: 'December 28, 2026',
  releaseDateISO: '2026-12-28',
  minAndroid: 'Android 7.0+',
  minSdk: 24,
  abi: 'arm64-v8a',
  apkSize: '124.7 MB',
  apkSizeBytes: 130779810,
  sha256: '58cf737111c5d26a4299408fee32b6acd7e326351c66dc3de76368effb8e9192',
  downloadUrl:
    'https://github.com/dewijs1509/pocket-ai/releases/download/v1.0.0/POCKET-AI-1.0.0-arm64-v8a.apk',
  x86Url:
    'https://github.com/dewijs1509/pocket-ai/releases/download/v1.0.0/POCKET-AI-1.0.0-x86_64.apk',
  sourceUrl:
    'https://github.com/dewijs1509/pocket-ai/releases/download/v1.0.0/pocket-ai-1.0.0-source.tar.gz',
  githubUrl: 'https://github.com/dewijs1509/pocket-ai',
  issuesUrl: 'https://github.com/dewijs1509/pocket-ai/issues',
  newIssueUrl: 'https://github.com/dewijs1509/pocket-ai/issues/new',
  licenseUrl: 'https://github.com/dewijs1509/pocket-ai/blob/main/LICENSE',
  releasesUrl: 'https://github.com/dewijs1509/pocket-ai/releases',
  releaseNotesUrl:
    'https://github.com/dewijs1509/pocket-ai/releases/tag/v1.0.0',
  docsUrl: '/documentation',
  privacyUrl: '/privacy',
  siteUrl: 'https://pocket-ai-w3id0a.freebuff.site',
} as const;

export const RELEASE_HIGHLIGHTS = [
  'Local GGUF import, model loading and 7 tuned chat modes',
  'Agent Studio, fast and deep Research, Voice Studio and Document Center',
  'Workflow conditions, local Git Studio and a hardened PIN lock',
  'Arm64-v8a APK signed with the POCKET AI release key',
] as const;

export const KNOWN_LIMITS = [
  'Research uses local documents only; there is no web research.',
  'Git Studio is local: no clone, fetch, pull, push, merge or rebase.',
  'PDF text extraction is best-effort; OCR and scanned-PDF support are not included.',
  'The published build uses CPU inference and has no Hexagon NPU backend.',
  'Model downloads can be cancelled, not paused and resumed.',
  'PIN lock protects access to the app; it does not encrypt the whole database.',
] as const;
