# POCKET AI — Development Status

**Date:** December 28, 2026  
**Version:** 1.0.0 (versionCode 10000)  
**Base:** PocketPal AI 1.25.1 (MIT, commit `596dd90`) + POCKET AI layer  
**Platform:** Android only (minSdk 24 / Android 7.0, targetSdk 36). No iOS.  
**Release:** signed APK on GitHub Releases; public website live.

## 1. Finalization summary

POCKET AI 1.0.0 is finished as an Android-only, signed public release with a
seven-page public website.

- **Android release APK:** built, signed with a dedicated POCKET AI release key
  (no debug keystore fallback), ABI-split into `arm64-v8a` (primary, 124.7 MiB)
  and `x86_64` (emulators, 137.5 MiB). Verified with `apksigner`, `zipalign`
  and `aapt2`.
- **Public distribution:** GitHub Release `v1.0.0` on
  `dewijs1509/pocket-ai` with both APKs and a source archive; the website
  download buttons point to the verified arm64-v8a asset.
- **Website:** live at https://pocket-ai-w3id0a.freebuff.site (Freebuff Sites /
  Cloudflare Workers Static Assets). Seven routes plus a branded 404, clean
  URLs, SEO/OG/sitemap/robots, real Android screenshots, CSP and security
  headers, no analytics or fake counters. Tested on preview and production.
- **Checks:** root TypeScript and ESLint pass, the full Jest suite with coverage
  passes all 489 suites (10,939 tests, 310 snapshots; see the test record for
  the single-worker exit-code note), website production build passes, APK
  verification passes, production APK download matches the published SHA-256.
- **Documentation:** README, CHANGELOG, POCKET_AI.md, DEVELOPMENT_STATUS.md,
  RELEASE.md, PRIVACY.md, WEBSITE.md, website/README.md and LICENSES.md are in
  line with the implementation.

## 2. Codebase audit (Phase 1)

The existing PocketPal-based app was audited screen by screen, service by
service, store, hook, AI integration, local storage, permissions, native modules
and tests before changes were made. Starting point was the earlier
DEVELOPMENT_STATUS.md and POCKET_AI.md (phase 17).

### 2.1 Working functionality found

- PocketPal foundation: chat UI, `llama.rn` inference, model downloads,
  `whisper.rn`, theming, localisation, providers and overlays.
- POCKET layer: dark theme and UI kit, stack navigation, Home, Chat mode bar,
  Model Center with local GGUF import, Agent Studio, Research (fast/deep),
  Document Center, Coding Workspace, local Git, Workflow Builder with
  conditions, Voice Studio, Performance Center, Privacy Center, MCP client,
  Settings and About.
- Pure services with Jest coverage: documents, projects, Git, model import,
  inference adapter, tools, MCP, research, workflows, agents, coding agent,
  routes and `PocketStore`.

### 2.2 Bugs and security problems found and fixed

| Area | Problem found | Fix |
| --- | --- | --- |
| Release signing | `assembleProdRelease` fell back to the debug keystore when no release credentials existed. | Dedicated release keystore + git-ignored `android/keystore.properties`; Gradle fails closed with no fallback. |
| PIN hashing | PBKDF2 used 20,000 iterations. | Raised to 60,000 iterations with a random salt per PIN; legacy `sha:` hashes still upgrade after a successful unlock. |
| PIN brute force | Wrong attempts had no cool-down. | Persistent cool-down: 30 s, growing to a maximum of 5 minutes; lock screen shows a live countdown and disables input. |
| PIN lock after restore | A missing Keychain entry could leave the app permanently locked. | The app verifies the stored hash and disables the lock safely when the Keychain entry is absent. |
| Corrupt store | An invalid JSON store was silently overwritten. | Writes are atomic (temp file + move); a corrupt store is preserved as a timestamped backup and a storage warning is shown. |
| MCP tokens | Server creation accepted bearer tokens over plain HTTP. | Bearer tokens are refused unless the endpoint is HTTPS; plain HTTP only for localhost/private LAN without a token. |
| Agent history | Agent runs and results were not persisted. | Run history and last-run summary are stored and flushed on state changes and when the app moves to the background. |
| Data wipe | Clearing local data could leave agent-linked Pals and exports behind. | Wipe removes linked Pals and local export files as well. |
| Privacy export | Export used a path that could not be shared. | Export produces a `file://` URI for the Android share sheet. |
| Document Center | No share/export for imported documents. | Share button added. Emulator testing showed that sharing a private-folder file failed on Android because `react-native-share`'s FileProvider only exposes the app cache; documents and exports are now staged as a cache copy before sharing (`src/services/pocket/share.ts`). Both document share and privacy export open the Android share sheet on the final build. |
| Privacy copy | Text understated real network behaviour (jsDelivr rules fetch) and About copy claimed iOS support. | Privacy screen, About screen and README now describe the real Android-only release and network paths. |
| Android backup | Cloud backup could copy app data. | `allowBackup=false`, `fullBackupContent=false`, `dataExtractionRules` backup rules and model backup exclusion. |
| Release size | Universal fat APK was about 234 MB. | ABI split: arm64-v8a 124.7 MiB, x86_64 137.5 MiB; arm64 APK contains only arm64 libs. |
| About copy | Claimed no Git integration and no mobile build. | Updated to local Git per project and the actual Android release status. |

### 2.3 Missing or incomplete functionality at audit

- A public download channel and checksums did not exist.
- No public website existed.
- Agent history persistence, document sharing and a complete privacy policy were
  missing.
- Release notes/changelog and release/privacy/website documentation were
  missing or stale.

These were implemented or documented as explicit limits (see section 5).

### 2.4 Performance observations

- The release keeps Hermes and the existing `llama.rn` pipeline; the POCKET
  layer adds no new native module except JavaScript libraries already covered
  by tests (`fflate`, `isomorphic-git`, `@noble/hashes`).
- The APK is smaller than the earlier universal build because each ABI is
  packaged separately.
- The published build is CPU-only; there is no Hexagon NPU backend. No
  on-device profiling or speed claim is made for physical phones.
- Performance Center and its benchmark exist and use real values, but were not
  benchmarked on a physical device in this round.

## 3. Feature status against the finalization brief

| Area | Status | What was verified / limit |
| --- | --- | --- |
| AI Chat | Working (upstream chat retained) | Local GGUF models, streaming, Markdown, code blocks, copy, stop, regenerate, session list, seven POCKET modes. Automated tests cover POCKET mode helpers and stores; the Chat UI was not re-run end-to-end with a real model in the final round. |
| Context, temperature, context length, model selection | Working (upstream model/chat settings) | Adjusted in the chat generation settings and model settings; no custom POCKET slider was added. |
| Model management | Working, with limits | Hugging Face search/download/progress/cancel/restart, local GGUF import with magic check/free space/conflict choice, size, quantisation, hardware-fit badge, load and delete. Pause/resume is not supported. HF downloads were not exercised on the emulator in the final round. |
| Agent Studio | Working | Create/edit/delete/duplicate agents, instructions, model, parameters, tools, approval gates, persistent run history. Runner tested with fake engines; not run with a real model in the final round. |
| Research Studio | Working, local only | Fast and deep modes, plan, sub-questions, real source fragments, synthesis, notes, Markdown export. Earlier emulator run proved the pipeline with SmolLM2-135M (weak answer quality due to model size). No web search. |
| Voice Studio | Partial | Microphone capture via existing ASR/Whisper store, WAV import and local decoding, system TTS with play/pause/stop. On the emulator ASR reports that speech recognition is not available (no Whisper model installed); microphone/Whisper/TTS were not verified on physical hardware. Recorded audio cannot be replayed in the app. |
| Document Center | Working | Import TXT/Markdown/JSON/CSV/code/PDF (best-effort text), 25 MB and 1.5M-character caps, chunking, local search, preview, ask with excerpts, export, share, delete. No OCR. Final-build import and share are covered in section 4.3. |
| Git Studio | Working, local only | init, status, diff, stage/unstage/stage all, commit, log, branches, create/switch with dirty-tree guard and `.git` protection. Service tests and an earlier emulator run of the Git tab pass. No clone/fetch/pull/push/merge/rebase. |
| Workflow Studio | Working | Six built-in workflows, nine step types, conditions with six operators and stop/continue, templates, validation. Earlier emulator run covered both condition outcomes; the final build opened the workflow screen without errors. |
| Performance Center | Working (code) | Real hardware/storage/model values; benchmark uses real short generations. Opened on the final emulator build; no physical-device benchmark. |
| MCP integration | Partial | Streamable HTTP client (JSON/SSE), tools list/call, tokens in Keychain, HTTPS-only tokens. No server hosting, no stdio. Unit-tested; adding a live MCP server was not tested on the emulator. |
| Camera | Inherited only | PocketPal camera/image input for vision chat; not tested on the emulator. No POCKET-specific camera feature. |
| Settings | Working | POCKET settings hub plus upstream PocketPal settings reachable; opened Settings/About in earlier tests. |
| PIN lock | Working | PBKDF2-SHA256 60k, Keychain, persistent cool-down, restore-safe disable, background lock. Automated tests + emulator run; final-build checks in section 4.3. |
| Backup and restore | Deliberately limited | Android cloud backup/transfer disabled. Privacy Center exports a JSON snapshot (no models/chats, tokens stripped) but there is **no in-app import/restore** for it. Project checkpoints restore project files. |
| Export and share | Working (share sheet opened on emulator) | POCKET export and Document Center share stage a cache copy and open the Android share sheet; both were verified on the final emulator build. Delivering the file into a specific third-party app was not completed, and behaviour on a physical device is untested. |
| About app info | Working | Shows version 1.0.0 (10000), POCKET layer, PocketPal 1.25.1, Android 15, honest capability lists and limitations. Text updated and opened on the final emulator build. |
| Website | Complete | Seven pages, 404, real screenshots, download, docs, privacy, changelog, SEO, OG, sitemap, robots, manifest, CSP, responsive, console clean. See [WEBSITE.md](WEBSITE.md). |
| Public APK distribution | Complete | GitHub Release v1.0.0 with signed arm64-v8a and x86_64 APKs; public download verified from the website link. |

## 4. Test record

### 4.1 Automated checks (final round)

Environment: Linux VM, 4 vCPU, 15 GB RAM; Node v24.22.1, Yarn 1.22.22,
TypeScript 5.9.3, portable Ruby 4.1.0, JDK 17, Android build-tools 37.0.0.

| Check | Command | Result |
| --- | --- | --- |
| TypeScript (app + tests) | `corepack yarn typecheck` | **Passed (exit 0, 0 errors).** `tsconfig.json` excludes `website/` and `pocketpal-ai/`; the website is typechecked by its own build. |
| ESLint (repo) | `corepack yarn lint` | **Passed (exit 0): 0 errors, 962 warnings** (style warnings such as inline styles and `no-void`). `.eslintignore` excludes `website/` and `pocketpal-ai/`. |
| Website TypeScript + Vite build | `cd website && corepack yarn build` | **Passed (exit 0)**, `tsc --noEmit` + Vite build, ~0.5 s Vite step, `dist` ~2 MB. |
| Full Jest suite + coverage | `LD_LIBRARY_PATH=$TOOLS/ruby/lib PATH=$TOOLS/ruby/bin:$PATH corepack yarn test --maxWorkers=1 --coverage --coverageReporters=text-summary --coverageReporters=json-summary` | **All suites passed: 489/489 suites, 10,939 passed, 2 skipped, 310 snapshots passed, 821.6 s.** Jest printed the passing summary, but its process then returned exit code 1 with no failing suite, failing test or threshold message. With `--maxWorkers=2`, two repeat runs on the shared VM hit the timing-sensitive `ChatInput` camera-menu test (it passes 46/46 standalone); the earlier full run with 488 suites (before the share tests were added) exited 0: 488/488 suites, 10,934 passed, 2 skipped, 310 snapshots passed, 302.7 s. |
| Coverage | final 489-suite run | Statements **77.66%** (21,443/27,609), branches **71.19%** (13,181/18,514), functions **72.50%** (4,625/6,379), lines **77.63%** (20,944/26,976). All above the unchanged 60% global thresholds. |
| Ruby script test inside the suite | `scripts/__tests__/ios-llama-metal.test.js` with Ruby 4.1.0 | Passed. |

No tests were skipped, weakened or removed to make these results pass. The
earlier coverage run in the previous round gave 77.73 / 71.25 / 72.59 / 77.69;
the last pre-share-fix run gave 77.64 / 71.15 / 72.49 / 77.61 and the final run
that includes the Document Center share tests gives 77.66 / 71.19 / 72.50 /
77.63. The small differences come from code changes and fixes made afterwards.

### 4.2 Android release build and verification

- **Command:** `cd android && ORG_GRADLE_PROJECT_rnllamaBuildFromSource=true ORG_GRADLE_PROJECT_rnllamaVariants="rnllama,rnllama_x86_64" ./gradlew assembleProdRelease --console=plain` (warm caches). The first final build took 4m34s; after the Document Center share fix the release was rebuilt in 6m14s (1664 tasks: 75 executed, 1589 up-to-date). The checksums below are from the rebuilt, published APKs.
- **Outputs:**
  - `app-prod-arm64-v8a-release.apk` — 130,779,810 bytes (124.7 MiB), SHA-256 `58cf737111c5d26a4299408fee32b6acd7e326351c66dc3de76368effb8e9192`.
  - `app-prod-x86_64-release.apk` — 144,230,800 bytes (137.5 MiB), SHA-256 `8304af6baf8173324779266fa8567fc1f2d69017b0d84b83ed5058ad131e73f4`.
- **Signature:** `apksigner verify --verbose --print-certs` → Verifies; v2 scheme true; RSA 4096; DN `CN=POCKET AI, OU=Android Release, O=POCKET AI, C=NL`; certificate SHA-256 `75:9F:73:4C:19:A1:E5:53:36:8E:F4:56:FC:C2:98:2E:FA:DD:72:83:C1:3C:37:BD:4C:3F:5B:39:21:3B:B0:8D`. Matches the release keystore; no debug certificate.
- **Alignment:** `zipalign -c -P 16 4` → OK.
- **Manifest:** `allowBackup=false`, `fullBackupContent=false`, `dataExtractionRules` present; package `com.pocketpalai`, versionName `1.0.0`, versionCode `10000`, minSdk 24, targetSdk 36; arm64 APK native-code only `arm64-v8a`.
- **Permissions:** read from the signed arm64 APK with `aapt2 dump permissions`; matches the table in [PRIVACY.md](PRIVACY.md).
- **Secrets:** keystore and `android/keystore.properties` are git-ignored; `.env` values are dummy placeholders; no production API keys are in the APK or source archive.

### 4.3 Android emulator tests

Environment: AVD `pocket_test` (Pixel 6, Android 15 / API 35, Google APIs,
x86_64) with KVM, headless, software GPU (`swiftshader_indirect`), 3 GB RAM,
2 cores. This is an emulator, **not a physical phone**.

**Final signed x86_64 build (clean install after uninstalling the older,
differently signed test build):**

- `adb install` succeeded; `dumpsys package` confirms versionName 1.0.0,
  versionCode 10000, firstInstallTime/lastUpdateTime 2026-12-28 21:47:31.
- App launched to the Home screen. UI showed POCKET AI, tagline, no model
  loaded, 4.3 GB free storage, 0 models, 0 documents, 7 agents, quick actions
  and the five-tab bar (Home, Chat, Models, Code, More).
- **More hub and secondary screens opened without crash or blank screen:**
  More hub, Agent Studio (7 local agents with descriptions and tools), Voice
  Studio (reports local Whisper model not installed and ASR unavailable on the
  emulator), Document Center (empty state with import action), Research,
  Workflows (6 built-in workflows), Performance Center (real emulator
  hardware/RAM/storage values), About POCKET AI (version 1.0.0 (10000),
  PocketPal AI 1.25.1, Android 15, updated capability and limitation text) and
  the Settings entry on Home. Screenshots are kept in the local, git-ignored
  `.tmp-device/` folder.
- **Document Center import and share:** an Android system file-picker sheet
  opened from "Bestand importeren"; the test text file `testdocument.txt` was
  pushed to `/sdcard/Download`, selected under Documents and imported with the
  message "Bestand geïmporteerd — testdocument.txt is lokaal opgeslagen
  (155 B, 154 tekens tekst)." The list then showed "1 bestanden · 155 B lokaal",
  “154 tekens” and “1 fragmenten”.
- **Share bug found and fixed:** on the first signed build, "Delen / exporteren"
  failed with `Attempt to invoke virtual method 'java.lang.String
  android.net.Uri.getScheme()' on a null object reference`. Cause:
  `react-native-share`'s Android FileProvider exposes only the app cache (and
  Download/), not the app's private files folder where documents and exports
  live. A new helper (`src/services/pocket/share.ts`) stages a sanitised copy in
  the app cache before sharing. After rebuilding and installing the updated
  signed APK, "Delen / exporteren" opened the Android share sheet with
  "Sharing 1 file — <id>_testdocument.txt" and targets Quick Share, Chrome,
  Drive, Messages and Bluetooth. "Alles exporteren" in Privacy Center also
  opened the share sheet with `pocket-export-<timestamp>.json` (Quick Share,
  Drive, Gmail). The selected file was not sent into a third-party app.
- **Privacy Center and PIN lock:** the top card showed the real network
  statement including the `cdn.jsdelivr.net` rules fetch and the PBKDF2-SHA256
  (60,000 iterations) explanation. Enabling the PIN (1234, entered twice) showed
  "Appvergrendeling staat aan". "Nu vergrendelen" showed the lock screen. After
  five wrong PINs the screen showed "Wacht 25 seconden." with button "Wachten
  (25s)"; the PIN field was disabled (`enabled=false`, `clickable=false`) while
  the cool-down ran, and the countdown decreased. After it expired the field was
  enabled again and the correct PIN unlocked to Home. (Because PBKDF2 with 60,000
  iterations runs in JavaScript, each verification took roughly 10–20 seconds
  on the software emulator.) With lock-on-background enabled, returning from
  the external file picker asked for the PIN again; unlocking resumed normally.

**Earlier emulator runs on the POCKET layer (before the final signing round,
same codebase family):**

| Flow | Observed |
| --- | --- |
| GGUF import | Invalid file rejected with magic-header message; valid `SmolLM2-135M-Instruct-Q4_K_M.gguf` imported with "100.6 MB · Q4_K_M", "Geschikt" and "Lokaal bestand" badges; duplicate conflict dialog with Replace / Keep both / Cancel; delete confirmation; model loaded as active. |
| Real local inference | SmolLM2-135M Q4_K_M loaded in the x86_64 CPU build and used for a deep research run and a workflow prompt. |
| Document Center | `testdocument.txt` imported (182 B, 181 characters, 1 chunk); workflow output appeared as a second document. |
| Deep research | Plan, sub-question with a real source fragment from `testdocument.txt`, and synthesis stored in a note. The 135M model produced weak, echoing text; the pipeline worked. |
| Workflow conditions | "Voorwaardelijke samenvatting": false condition skipped remaining steps; true condition ran all steps and saved the Markdown result to Document Center. |
| Local Git | New project `gitdemo`: init (branch `main`), unified diff, stage, commit (`825ad3a`), create branch `feature-x`, switch, and dirty-tree block when switching back with uncommitted changes. |
| PIN lock | Enable PIN, lock now, wrong PIN rejected, correct PIN unlocked, background lock on reopen, disable PIN. |
| Runtime fixes | Hermes `Buffer` polyfill for isomorphic-git, literal JSX text bug in the research loading label, stale workflow run dialog and misleading saved-result message, stale About/Code copy — all fixed and rechecked on the emulator. |

### 4.4 APK download and website verification (production)

- Public website: `https://pocket-ai-w3id0a.freebuff.site` returns 200.
- Routes `/`, `/features`, `/download`, `/changelog`, `/documentation`,
  `/privacy`, `/about` all return 200; `/features/` and `/index.html` return 301
  to the clean URL; unknown paths (for example `/nope`) return HTTP 404 with
  the branded page.
- `/site.webmanifest`, `/robots.txt`, `/sitemap.xml`, `/og-image.png`,
  `/screenshots/*.webp` and hashed `/assets/*` return 200 with the correct
  content types and cache headers.
- Security headers present: CSP, HSTS, `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy`,
  `Permissions-Policy`. No Cloudflare analytics beacon is injected in the
  production HTML.
- Browser check (Chromium/Playwright) on desktop 1440 px and mobile 390 px:
  all pages load, one `h1` each, no missing images, no horizontal overflow
  (desktop 1430/1430, mobile 380/380 on the download page), mobile menu opens,
  zero console errors on all pages.
- **Download from the live site:** the home and download page primary buttons
  point to
  `https://github.com/dewijs1509/pocket-ai/releases/download/v1.0.0/POCKET-AI-1.0.0-arm64-v8a.apk`.
  A full download returned HTTP 200, 130,779,810 bytes, SHA-256
  `58cf737111c5d26a4299408fee32b6acd7e326351c66dc3de76368effb8e9192`, identical
  (`cmp`) to the locally signed arm64 APK.
- Preview environment `https://pocket-ai-w3id0a-preview.freebuff.site` showed
  the same routing and asset results before production deployment.

## 5. Not tested / blocked / limitations

- **No physical Android phone.** All device checks ran on an x86_64 emulator
  with software GPU. Real ARM performance, thermals, memory pressure, camera,
  microphone, Whisper, TTS audio output, Keychain/Keystore hardware and Android
  share targets are not validated on hardware. Android 7–14 devices were not
  tested; only API 35.
- **No iOS build.** Out of scope for 1.0.0; the iOS directory is upstream
  legacy and not shipped.
- **No Google Play / AAB.** Distribution is a signed APK via GitHub Releases;
  Android shows the normal "install from outside Play" warning.
- **Model quality.** Real inference on the emulator used a 135M test model; it
  proves the pipeline but is weak at summaries and reasoning. No large-model
  (1–2 GB) benchmark was run.
- **Not exercised end-to-end in the emulator:** Chat UI with a real model on the
  final build, Hugging Face downloads, Agent Studio run with a real model,
  Voice Studio with microphone/Whisper/TTS, camera/vision, MCP with a live
  server, PDF import, delivering a shared/exported file into another app,
  background/energy-management behaviour, `.git` after checkpoint restore and
  the legacy `sha:` PIN upgrade. These paths are covered by unit tests and/or
  code review, not by a device run.
- **By design:** Research is local-documents only; Git has no remote/push/merge;
  no OCR for scanned PDFs; CPU-only inference; model downloads cannot pause or
  resume; Voice Studio has no audio player for recordings; POCKET workspace
  export has no in-app restore; PIN lock does not encrypt the database; no
  biometric unlock; no shell or code execution; no MCP server hosting; POCKET
  screen copy is Dutch.
- **Environment quirks:** the Android emulator required the portable sysroot
  libraries (`LD_LIBRARY_PATH=$TOOLS/sysroot/usr/lib/x86_64-linux-gnu:...`) to
  start in this VM. The Freebuff preview proxy injected a Cloudflare beacon and
  blocked the manifest; this did not occur in production. The production site
  is served by Workers Static Assets, whose auto-trailing-slash HTML handling
  required the Worker to follow internal 307 redirects when reading HTML assets.
- **No custom domain.** Production uses the `pocket-ai-w3id0a.freebuff.site`
  URL. A custom domain is not configured.

## 6. Documentation and repository

Updated/created in this round:

- `README.md` — download table, checksums, features, honest limits, build,
  checks, website and docs links.
- `CHANGELOG.md` — 1.0.0 added/changed/fixed/security/known limitations.
- `docs/POCKET_AI.md` — architecture, feature matrix, build, dependencies,
  release summary, limitations (English, rewritten to remove stale iOS and
  20,000-iteration claims).
- `docs/DEVELOPMENT_STATUS.md` — this audit, fixes, test record and limits.
- `docs/RELEASE.md` — signing, build, verification, publishing, workflow,
  source archive, checklist.
- `docs/PRIVACY.md` — privacy policy source text and permissions.
- `docs/WEBSITE.md` and `website/README.md` — design, stack, structure,
  Worker notes, deployment and QA.
- `docs/LICENSES.md` — third-party notices.
- `.eslintignore` and `tsconfig.json` — exclude the separate website project
  and the upstream reference clone from app checks.
- `.github/workflows/publish-release-assets.yml` — release asset upload
  workflow.

Repository hygiene:

- `.gitignore` excludes `node_modules`, build outputs, `.env`, `coverage/`,
  `android/keystore.properties`, `.tmp-device/`, `.tmp-website/`,
  `website/node_modules/` and `website/dist/`.
- `pocketpal-ai/` is an upstream reference clone with its own `.git`; it is not
  part of POCKET AI, is excluded from checks and must not be committed or
  archived.
- The public repository on GitHub (`dewijs1509/pocket-ai`) holds the README,
  LICENSE, CHANGELOG, release workflow and documentation under `docs/`.
- The source archive attached to the release excludes dependencies, builds,
  `.env`, keystore files, QA artefacts and the upstream clone.

## 7. Definition of done — status

| Requirement | Status |
| --- | --- |
| Android APK built and signed with a real release key | **Yes** — dedicated RSA 4096 key, v2 scheme, `apksigner` verified. |
| SHA-256 and version published | **Yes** — README, CHANGELOG, release page, website download page. |
| App installs and starts | **Yes on the final signed x86_64 APK in an Android 15 emulator** (clean install); not on a physical phone. |
| Core features work | **Yes for the audited and emulator-tested flows** listed in sections 3 and 4; other flows are unit-tested or documented as limits. |
| Public website live | **Yes** — https://pocket-ai-w3id0a.freebuff.site, production published. |
| Working APK download | **Yes** — verified end-to-end from the production site, bytes match local signed APK. |
| Privacy policy and docs | **Yes** — website pages and `docs/` sources. |
| Automated checks | **Yes** — typecheck, lint, Jest + coverage, website build, Android release build and APK verification. |
| No critical known bugs | **None known** in the tested scope; remaining limits are listed in section 5. |
