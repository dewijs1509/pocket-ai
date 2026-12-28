<div align="center">

<img src="src/assets/pocket-ai-icon.png" alt="POCKET AI" width="96" />

# POCKET AI

**YOUR AI. YOUR DEVICE. YOUR CONTROL.**

A private-first AI workspace for Android. Local GGUF models, focused tools and
clear boundaries — in your pocket.

[Website](https://pocket-ai-w3id0a.freebuff.site) ·
[Download](https://github.com/dewijs1509/pocket-ai/releases/tag/v1.0.0) ·
[Documentation](docs/POCKET_AI.md) ·
[Changelog](CHANGELOG.md) ·
[Privacy](https://pocket-ai-w3id0a.freebuff.site/privacy)

</div>

POCKET AI is an **independent, Android-only fork** of
[PocketPal AI](https://github.com/a-ghorbani/pocketpal-ai) 1.25.1 (MIT, commit
`596dd90`). It is not an official PocketPal app and is not affiliated with or
endorsed by the PocketPal project. The upstream README is kept in
[docs/UPSTREAM_README.md](docs/UPSTREAM_README.md).

## Download

| Asset | Device | Size | SHA-256 |
| --- | --- | --- | --- |
| `POCKET-AI-1.0.0-arm64-v8a.apk` | Android phones (recommended) | 124.7 MiB (130,779,810 bytes) | `58cf737111c5d26a4299408fee32b6acd7e326351c66dc3de76368effb8e9192` |
| `POCKET-AI-1.0.0-x86_64.apk` | Android emulators / x86_64 | 137.5 MiB (144,230,800 bytes) | `8304af6baf8173324779266fa8567fc1f2d69017b0d84b83ed5058ad131e73f4` |

- Version **1.0.0** (versionCode `10000`), package `com.pocketpalai`.
- Android 7.0+ (API 24), target SDK 36. The arm64 APK contains only
  `arm64-v8a` native libraries.
- Signed with the POCKET AI release key: APK Signature Scheme v2, RSA 4096.
  Certificate SHA-256:
  `75:9F:73:4C:19:A1:E5:53:36:8E:F4:56:FC:C2:98:2E:FA:DD:72:83:C1:3C:37:BD:4C:3F:5B:39:21:3B:B0:8D`.
- POCKET AI is not distributed on Google Play. Android shows a warning when an
  app is installed from outside the Play Store; only install the APK from the
  website or the official GitHub release.
- Verify the APK before installing: compare its SHA-256 with the table above.
  See the [download page](https://pocket-ai-w3id0a.freebuff.site/download#verify)
  for instructions.

## What is in POCKET AI

POCKET AI keeps the PocketPal foundation (chat UI, `llama.rn` inference, model
downloads, speech, theming and local storage) and adds a POCKET layer:

- **Home Control Center** with real model, hardware, storage and agent status.
- **AI Chat** with local GGUF models, streaming answers, Markdown and code
  blocks, multiple conversations, stop generation, and seven chat modes
  (General, Coding, Research, Writing, Analysis, Creative, Assistant).
- **Model Center** with Hugging Face search and downloads, hardware-fit hints,
  local model management and **local GGUF import** with magic-header check,
  free-space check and duplicate handling.
- **Agent Studio** with custom agents, instructions, per-agent model and
  parameters, local and MCP tools, approval gates, error handling and
  persistent run history.
- **Research Studio**: fast and deep, source-grounded research over local
  documents only. Deep mode plans sub-questions, retrieves sources for each
  and writes a synthesis. No web search.
- **Voice Studio**: microphone capture, on-device Whisper transcription, WAV
  import and system text-to-speech.
- **Document Center**: import TXT, Markdown, JSON, CSV, code and PDF
  (best-effort text extraction); local chunking, search, questions with source
  excerpts, export and share through Android's share sheet.
- **Coding Workspace**: local projects, editor, highlighting, diff,
  checkpoints, static checks, a tool-using coding agent and **local Git**
  (init, status, diff, stage, commit, branch create/switch). No shell, no
  remote.
- **Workflow Automation**: six built-in workflows and a step editor with input,
  document, transcription, project, prompt, agent, research, condition and save
  steps. Conditions have six operators and stop-or-continue behaviour.
- **Performance Center**, **MCP client**, **Settings**, **Privacy Center** and
  **About**.
- **Privacy & security**: no account, no ads, no analytics in the POCKET layer;
  Android cloud backup and device transfer disabled; atomic local JSON writes
  with corrupt-file recovery; PIN lock with salted PBKDF2-SHA256 (60,000
  iterations) in the Android Keychain, brute-force cool-down and restore-safe
  behaviour; local export and selective wipe.
- **Premium website** with seven pages, real Android screenshots, public APK
  download and checksum. Source in [`website/`](website/README.md).

## Honest limitations

These boundaries are part of the product, not hidden fine print:

- **Android only.** There is no iOS build, and none is planned for this
  release.
- **Research is local only.** It searches documents on the device. It does not
  search the web.
- **Git Studio is local only.** No clone, fetch, pull, push, remote management,
  merge or rebase.
- **No OCR.** PDF text extraction is best-effort and works only when a PDF
  contains extractable text. Scanned PDFs and images are not OCR'd locally.
- **CPU inference.** The published APK is built CPU-only; there is no Hexagon
  NPU backend. Speed and answer quality depend on the device and the model.
- **Model downloads** can be cancelled and restarted, not paused and resumed.
- **Voice Studio** decodes only PCM/float WAV locally. Recorded audio cannot be
  replayed inside Voice Studio. System TTS voices labelled “network” may send
  text to Google or another TTS provider.
- **PIN lock gates access; it does not encrypt the database.** If you forget
  your PIN, the only recovery is clearing app data.
- **Network features are optional but real:** POCKET fetches a small
  device-compatibility rules file from jsDelivr at startup; Hugging Face
  search/downloads, MCP servers, feedback sharing and system TTS use the
  network only through their features. See the
  [privacy policy](docs/PRIVACY.md) and the website `/privacy` page.
- **No shell or OpenCode runtime.** The coding agent works on project files
  with tools and approval gates; static checks validate JavaScript syntax and
  JSON only.
- **Not on Google Play.** Distribution is a signed APK through GitHub Releases.
  A Play Store listing and production AAB are not part of this release.
- **Testing scope.** The release was tested on an Android 15 (API 35) x86_64
  emulator and with the automated test suite. It was not tested on physical ARM
  phones or every Android version from 7.0 to 16. See
  [docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md) for the exact test
  record.

## Build from source

### Requirements

- Node.js 20 or newer (tested with Node 24), `corepack` and Yarn 1.22.x (from
  the lockfile). Ruby is needed for the full test suite (fastlane scripts).
- Android: JDK 17, Android SDK with compile SDK 37 / build-tools 37.0.0, NDK
  27.3.13750724 and/or 28.2.13676358, CMake. `llama.rn` and `whisper.rn` are
  built from source.
- A `.env` file (dummy values are enough for a local build; see `.env.example`)
  and a placeholder `android/app/google-services.json` are created by the
  project's normal postinstall steps.
- Release signing: `android/keystore.properties` (git-ignored) with
  `storeFile`, `storePassword`, `keyAlias` and `keyPassword`, or the
  environment variables `APP_RELEASE_STORE_FILE`, `APP_RELEASE_STORE_PASSWORD`,
  `APP_RELEASE_KEY_ALIAS` and `APP_RELEASE_KEY_PASSWORD`.
  **Never commit the keystore or its passwords.**

### Setup

```bash
corepack yarn install --frozen-lockfile
cd website && corepack yarn install --frozen-lockfile && cd ..
```

If `node_modules` was installed with `--ignore-scripts`, apply the bundled
patches once with `npx patch-package --error-on-fail`.

### Android release build

```bash
cd android
ORG_GRADLE_PROJECT_rnllamaBuildFromSource=true \
ORG_GRADLE_PROJECT_rnllamaVariants="rnllama,rnllama_x86_64" \
./gradlew assembleProdRelease --console=plain
```

Outputs (ABI split):

- `android/app/build/outputs/apk/prod/release/app-prod-arm64-v8a-release.apk`
- `android/app/build/outputs/apk/prod/release/app-prod-x86_64-release.apk`

The build fails if the release keystore is missing; there is no fallback to
the debug keystore. Copy the APKs to the public asset names
(`POCKET-AI-<version>-arm64-v8a.apk`, `POCKET-AI-<version>-x86_64.apk`) and
publish them with the matching SHA-256 values. Full steps are in
[docs/RELEASE.md](docs/RELEASE.md).

```bash
# Verify signature and alignment
$ANDROID_HOME/build-tools/37.0.0/apksigner verify --verbose --print-certs \
  android/app/build/outputs/apk/prod/release/app-prod-arm64-v8a-release.apk
$ANDROID_HOME/build-tools/37.0.0/zipalign -c -P 16 4 \
  android/app/build/outputs/apk/prod/release/app-prod-arm64-v8a-release.apk
```

### Checks

```bash
corepack yarn typecheck
corepack yarn lint
corepack yarn test --maxWorkers=2
```

The full Jest suite needs Ruby (for `scripts/__tests__/ios-llama-metal.test.js`).
Coverage thresholds are 60% for statements, branches, functions and lines. See
[docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md) for the latest numbers.

### Website

```bash
cd website
corepack yarn dev       # http://localhost:3000
corepack yarn build     # typecheck + static build into website/dist
corepack yarn preview   # serve the production build on port 4173
```

The website is a Vite + React + TypeScript MPA with Tailwind CSS v4, Framer
Motion and self-hosted fonts. Deployment details, the Cloudflare Worker and
the Sites manifest are in [website/README.md](website/README.md).

## Repository layout

| Path | Contents |
| --- | --- |
| `src/screens/pocket/` | POCKET screens (Home, Models, Agents, Research, Voice, Files, Workflows, Privacy, …) |
| `src/services/pocket/` | Pure services: documents, projects, Git, model import, inference, agents, research, workflows, MCP, coding agent, tools |
| `src/store/PocketStore.ts` | MobX store for POCKET data, lock state, history and persistence |
| `src/components/pocket/` | POCKET UI kit, chrome, lock screen, approval sheet |
| `src/navigation/pocketRoutes.ts` | Stack routes |
| `android/` | Android project, signing config, release build setup |
| `website/` | Public website (Vite MPA, Worker, assets) |
| `docs/` | Technical docs, development status, release, privacy, website, licenses |
| `CHANGELOG.md` | Version history |
| `assets/`, `src/assets/` | App icons and brand assets |

## Documentation

- [docs/POCKET_AI.md](docs/POCKET_AI.md) — architecture, services, screens,
  dependencies and boundaries
- [docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md) — phases, test
  results, known gaps and next steps
- [docs/RELEASE.md](docs/RELEASE.md) — release signing, build, verification and
  publishing
- [docs/PRIVACY.md](docs/PRIVACY.md) — privacy policy source text and network
  behaviour
- [docs/WEBSITE.md](docs/WEBSITE.md) — website design, build and deployment
- [website/README.md](website/README.md) — site structure, Worker and Sites
- [CHANGELOG.md](CHANGELOG.md) — version history
- [docs/LICENSES.md](docs/LICENSES.md) — third-party licenses

## License

POCKET AI is released under the [MIT License](LICENSE). The upstream copyright
notice of PocketPal AI (© 2024 Asghar Ghorbani) is kept in `LICENSE`. POCKET AI
is an independent fork and is not affiliated with or endorsed by PocketPal AI.
