# POCKET AI — Technical Documentation

**Tagline:** YOUR AI. YOUR DEVICE. YOUR CONTROL.  
**Version:** 1.0.0 (versionCode 10000) — Android only  
**Foundation:** [PocketPal AI](https://github.com/a-ghorbani/pocketpal-ai) 1.25.1
(MIT, commit `596dd90`) plus the POCKET AI layer.

POCKET AI is an independent, private-first AI workspace for Android. It keeps
the PocketPal foundation — chat UI, `llama.rn` inference, model downloads,
speech engines, theming and local storage — and adds its own layer: a dark
navigation and design system, Home Control Center, Model Center with local GGUF
import, Coding Workspace with a local Git tab, a tool-using coding agent, Agent
Studio, an MCP client, Document Center, Research Studio (fast and deep),
Workflow Automation with conditions, Voice Studio, Performance Center, Privacy
Center and a public website.

POCKET AI is **not** an official PocketPal app and **not** an official OpenCode
runtime. OpenCode was used only as design inspiration for how the coding agent
works.

## 1. Scope and honesty

- **Android only.** There is no iOS build in 1.0.0 and none is planned for this
  release. The `ios/` directory remains from upstream PocketPal but is not part
  of the supported product.
- **No new app from scratch.** The existing architecture is kept where it works;
  the POCKET screens live beside the PocketPal screens and reuse its stores,
  engine and UI providers.
- **Free, no account.** No paid API, subscription or account is needed. Optional
  PocketPal Plus features remain in the upstream layer and are not required for
  POCKET tools.
- **Local-first, not offline-only.** Models, chats, documents, projects, agents,
  workflows and settings stay on the device. The app fetches a small
  device-compatibility rules file from jsDelivr at startup, and features such
  as Hugging Face search/downloads, MCP servers, feedback sharing and
  network-labelled TTS use the internet only when used. See
  [PRIVACY.md](PRIVACY.md).
- **No fake functionality.** Agents and workflows only report success when a
  tool or step actually succeeded. Limits are built into the UI copy and
  documentation (see section 9).

## 2. Architecture

### 2.1 App start and navigation

- `App.tsx` replaces the PocketPal drawer entry with a
  `@react-navigation/stack` navigator (`createStackNavigator`) using a dark
  POCKET theme.
- Start order: `AppWithMigration` → `uiStore` hydration → `pocketStore.hydrate()`
  → splash (`PocketSplash`) → optional PIN lock (`PocketLockScreen`) → main
  navigator.
- Main routes share the `PocketTabBar`: `Home`, `Chat` (existing `ROUTES.CHAT`),
  `Models` (`ROUTES.MODELS`), `Code`, `More`.
- The `More` hub groups Agents, Voice Studio, Document Center, Research,
  Workflows, Performance, Privacy, MCP, Settings and About POCKET.
- PocketPal screens (Pals, Benchmark, About, DevTools, legacy Models/Settings)
  stay reachable as stack routes with the native header, so existing features
  and deep links keep working.
- `PocketApprovalSheet` is mounted globally for approval of writing or
  destructive agent actions.
- Existing providers and overlays are kept: `GestureHandlerRootView`,
  `SafeAreaProvider`, `KeyboardProvider`, `PaperProvider`, `L10nContext`,
  `BottomSheetModalProvider`, `TTSSetupSheet`, `DownloadOverlay`,
  `HubRunSheetHost`, `PlusHost`, `AutomationBridge` (E2E).

### 2.2 POCKET layer

| Layer | Location | Responsibility |
| --- | --- | --- |
| Theme | `src/theme/pocket.ts`, `src/hooks/usePocketTheme.ts` | Dark palette (black/deep charcoal, violet/blue accents), spacing, typography |
| UI kit | `src/components/pocket/PocketUI.tsx`, `PocketIcon.tsx`, `PocketLogo.tsx`, `PocketChrome.tsx` | Screen, header, cards, buttons, badges, modal, tab bar, splash, lock screen, approval sheet |
| Navigation | `src/navigation/pocketRoutes.ts` | Route constants and param types |
| Services | `src/services/pocket/*.ts` | Pure, testable logic with no React |
| State | `src/store/PocketStore.ts` | MobX store for preferences, documents, projects, agents, MCP, voice, research, workflows, benchmarks, network log and lock state |
| Screens | `src/screens/pocket/*.tsx` | Home, Chat mode bar, Models, Code, Workspace, Agents, MCP, Voice, Files, Research, Workflows, Performance, Privacy, Settings, More, About |

`PocketStore` is deliberately separate from `src/store/index.ts` (which is
mocked in Jest) and is imported directly.

### 2.3 Local storage and data safety

All POCKET data lives in the app’s private Documents directory:

- `Documents/pocket-ai/store/meta.json` — preferences, projects, agents, agent
  run history, workflows, MCP servers, tools, transcripts, research notes,
  benchmarks, network log (max 120 events), PIN cool-down state.
- `Documents/pocket-ai/store/documents.json` — document metadata and chunks.
- `Documents/pocket-ai/documents/` — imported and generated files.
- `Documents/pocket-ai/projects/<projectId>/` — project files.
- `Documents/pocket-ai/projects/<projectId>/.git/` — local Git repository
  (isomorphic-git). `.git` is hidden from project listings and search, blocked
  for project read/write/delete operations and preserved by checkpoint restore.
- `Documents/pocket-ai/checkpoints/<projectId>/<checkpointId>/` — project
  restore points.
- `Documents/pocket-ai/exports/` — exported JSON and Markdown files.

Sensitive values live in the Android Keychain/Keystore through
`react-native-keychain`: MCP tokens (`pocket_mcp_token_<serverId>`) and the PIN
hash (`pocket_ai_app_lock`). The PIN itself is never stored.

Store writes are atomic (temp file then move). A corrupt store JSON is kept as a
timestamped backup and the app starts with clean state and shows a storage
warning instead of silently overwriting the file.

Android cloud backup and device-to-device transfer are disabled in the manifest
(`allowBackup=false`, `fullBackupContent=false`, `dataExtractionRules`).

### 2.4 Inference and models

- Chat uses the existing PocketPal pipeline (`modelStore.acquireGeneration()`,
  `llama.rn`) with streaming, Markdown, code blocks, multiple sessions and stop
  generation.
- `LocalInferenceAdapter` (`src/services/pocket/inference.ts`) exposes one
  narrow `complete` interface for POCKET features (agents, research, workflows,
  coding agent, benchmarks).
- `assertLocalModelReady()` rejects remote OpenAI-compatible models
  (`ModelOrigin.REMOTE`) for POCKET tools, so prompts cannot silently go to a
  network server.
- `completeWithEngine()` is unit-tested with a fake engine: streaming deltas,
  tool calls, timings, abort and error handling. Generation leases are always
  released with `lease.end()`.
- Local GGUF import (`src/services/pocket/modelImport.ts` + `PocketModelsScreen`):
  file picker → `keepLocalCopy` to a temporary `.part` file in
  `Documents/models/local` → GGUF magic-header check (`GGUF`) → size and free
  space check → conflict choice (replace / keep both / cancel) →
  `modelStore.addLocalModel`. When replacing, the old file is removed only
  after the new copy is valid; temporary files are cleaned up on errors and
  paths are sanitised (no path separators or `..`, max 120 characters, `.gguf`
  extension required).
- Model Center shows Hugging Face search and downloads, progress, cancel and
  restart, size, quantisation, hardware-fit badges and local model management.
  Downloads cannot be paused and resumed.
- The published APK is built **CPU-only**; there is no Hexagon NPU backend.

### 2.5 Coding Workspace, coding agent and local Git

- `src/services/pocket/projects.ts`: project service over an injectable
  `ProjectFs`. Every path goes through `resolveWithin` / `normalizeRelativePath`;
  `..` and absolute paths are rejected. It provides list/read/write/delete/search,
  checkpoints, restore, static checks and an LCS-based unified diff.
- `src/services/pocket/codingAgent.ts`: tool loop with `list_files`, `read_file`,
  `search_project`, `write_file`, `delete_file`, `create_checkpoint`,
  `restore_checkpoint` and `run_checks`. Writes, deletes and restores always ask
  for approval through `requestApproval`; the first change creates a checkpoint
  automatically. `run_checks` validates JavaScript syntax (compile-only after
  ESM stripping) and JSON parsing only. No code is executed and there is no
  shell.
- `src/services/pocket/git.ts`: local Git on `isomorphic-git` (pure JavaScript)
  with an injectable filesystem adapter and an RNFS adapter. It supports `init`,
  `status`, `stage`, `unstage`, `stageAll`, `diff`, `commit`, `log`, `branches`,
  `createBranch` and `checkoutBranch`, plus branch-name, path and status
  helpers. Branch switching is refused while uncommitted changes exist; there is
  no automatic merge or rebase. Commits use the local author
  `POCKET AI <pocket-ai@local>` and there is **no network transport** (no clone,
  fetch, pull, push or remote management).
- A `Buffer` polyfill is installed on `globalThis.Buffer` before the first Git
  call, because the browser build of isomorphic-git needs it and Hermes does not
  provide a global `Buffer`.
- The Workspace screen has projects, file tree, editor, saved/read-only
  highlighted preview, diff viewer, checkpoints, agent conversation, check
  results and a **Git tab** (initialise, branch chips, new branch, status,
  stage/unstage per file, stage all, diff, commit, history with short SHA).

### 2.6 Agents, MCP and tools

- `agentRunner.ts`: engine-independent tool loop with OpenAI-style function
  calls, up to 20 steps, tool results and error capture.
- Agent Studio: create, edit, duplicate, delete and test agents; per-agent
  instructions, model, parameters, tools, memory notes and persistent run
  history (runs, step summaries, results and the last run summary survive
  restarts). Deleting a wipe removes agent-linked Pals.
- `tools.ts`: built-in local tools `list_documents`, `search_documents`,
  `read_document`, `current_datetime`.
- `mcp.ts`: optional MCP client over Streamable HTTP (JSON-RPC 2.0:
  `initialize`, `notifications/initialized`, `tools/list`, `tools/call`) with
  JSON and SSE responses. Bearer tokens are stored in the Keychain and are
  **refused for plain `http://` endpoints**; plain HTTP is allowed only for
  localhost/private LAN targets without a token. POCKET does not host an MCP
  server and does not support stdio servers.

### 2.7 Documents, Research and Workflows

- `documents.ts`: local plain text, Markdown, JSON, CSV and code; best-effort PDF
  (uncompressed and FlateDecode streams, literal/hex text operators, via
  `fflate`); images only through vision chat; local WAV decoding to 16 kHz mono
  PCM16 for Whisper. Import limit: 25 MB per file, 1.5 million characters of
  extracted text.
- Chunking and deterministic lexical ranking (term frequency plus document-name
  bonus); no embeddings, no network.
- Documents can be searched, previewed, queried with source excerpts, exported,
  shared through Android’s share sheet and deleted. `src/services/pocket/share.ts`
  stages a sanitised copy in the app cache before calling `react-native-share`,
  because that library’s Android FileProvider exposes only the cache and
  `Download/` folders, not the app’s private files directory. Privacy Center
  exports use the same helper.
- `research.ts`: Research Studio with real source fragments, prompt rules against
  invented citations and an explicit “No source coverage” label when no source
  is found. **Fast** does one retrieval and one answer. **Deep**
  (`runDeepResearch`) asks the local model to plan up to three sub-questions
  (model knowledge, labelled as such), answers each with its own retrieval and
  source fragments, deduplicates sources and writes one synthesis. A failed
  sub-question is marked failed and skipped; if all fail the research stops with
  an error. Steps are stored, shown and exported as Markdown. Notes can be
  exported or sent to chat. Research never searches the internet.
- `workflows.ts`: sequential workflow runner with steps `input`, `document`,
  `transcribe`, `project`, `prompt`, `agent`, `research`, `condition` and `save`;
  validation, templates (`{{input}}`, `{{previous}}`, `{{document}}`) and six
  built-in workflows. A `condition` step supports `contains`, `not_contains`,
  `equals`, `not_equals`, `empty` and `not_empty` (case-insensitive where
  applicable), checks the last output (or document/input text) and skips
  following steps when `stopOnFalse` is true (default) or continues with the
  previous output. The editor is list-based, not a free canvas.

### 2.8 Voice, Performance, Privacy and Security

- Voice Studio uses the existing `asrStore` / `whisperAsrEngine` and
  `useVoiceCapture` for recording and local Whisper transcription, and `ttsStore`
  for text-to-speech. Transcripts are stored locally. PCM/float WAV files can be
  imported and transcribed locally. Recorded audio is not kept as a playable
  file and there is no audio player inside Voice Studio; TTS uses system voices
  (voices labelled “network” may send text to an online provider).
- Performance Center shows real values from `modelStore`, hardware detection,
  storage and downloads. The benchmark runs real short generations through
  `LocalInferenceAdapter` and stores tokens/s, TTFT and duration. Temperature is
  shown only when the platform provides it.
- Privacy Center: overview of local data, clearing chats/models/projects/documents,
  export of POCKET data (JSON) through the share sheet, wipe of POCKET data, PIN
  lock, network log and an optional network gate.
- PIN lock: salted PBKDF2-SHA256 with **60,000 iterations**, 32-byte derived key
  and a random salt per PIN, stored in the Android Keychain. Repeated wrong
  attempts trigger a persistent cool-down starting at 30 seconds and growing to
  a maximum of 300 seconds; the lock screen shows a live countdown and disables
  input. If the Keychain entry is missing (for example after a device restore),
  the app verifies this and disables the lock instead of locking the user out.
  The PIN gates access; it is not database encryption. There is no biometric
  unlock in 1.0.0.
- Export writes a JSON snapshot of POCKET workspace data (MCP settings without
  tokens; no models or chats) and opens the share sheet using a `file://` URI.
  Wipe removes documents, projects, checkpoints, transcripts, research notes,
  benchmarks, custom agents and workflows, MCP servers and tokens, agent-linked
  Pals and local export files; models and chat history are managed separately.
- Network log kinds: `hf-search`, `model-download`, `mcp-call`, `optional-web`,
  `update-check`.
- Shared modules are imported only where used; the POCKET layer adds no ad or
  analytics SDK.

## 3. Screens and routes

| Screen | Route | Contents |
| --- | --- | --- |
| Home | `Home` | Model status, storage, model count, recent chats/projects, agent status, hardware, shortcuts |
| Chat | `Chat` | Existing `ChatView` with POCKET mode bar, session list, model info |
| Models | `Models` | Hugging Face search, downloads, active downloads, local models, **import own GGUF from device**, hardware-fit estimate, legacy model management |
| Code | `Code` | Projects, open workspace, start coding agent |
| More | `More` | Hub to secondary screens and legacy tools |
| Chat sessions | `PocketChatSessions` | Search, open, rename, delete, export |
| Agents | `PocketAgents` / `PocketAgentEdit` | Agent Studio |
| MCP | `PocketMcp` | Add servers, discover/enable tools, call tools |
| Workspace | `PocketWorkspace` | Files, editor, diff, checkpoints, agent, checks, **Git tab** |
| Voice | `PocketVoice` | Record, transcribe, TTS, history |
| Files | `PocketFiles` | Document Center: import, search, preview, ask, share, delete |
| Research | `PocketResearch` | Fast and deep local research, steps, notes, export |
| Workflows | `PocketWorkflows` / `PocketWorkflowEdit` | Manage and edit workflows |
| Performance | `PocketPerformance` | Measurements, benchmark, hardware, storage |
| Privacy | `PocketPrivacy` | Data, export, wipe, lock, network log |
| Settings | `PocketSettings` | Appearance, AI, Models, Storage, Privacy, Performance, About |
| About | `PocketAbout` | Version, fork explanation, licences, Android-only release notes |

POCKET-specific screen copy is in Dutch in 1.0.0; upstream PocketPal screens
follow the device language where translations exist.

## 4. Feature status

### Working (implemented, with automated tests and/or emulator evidence)

| Feature | Evidence |
| --- | --- |
| Local chat, streaming, Markdown, code blocks, copy, regenerate, stop | Existing PocketPal chat retained; POCKET mode bar added. Not re-run end-to-end in the final emulator smoke test. |
| Seven chat modes through local Pals and instructions | Pure helpers tested |
| Chat session search/rename/delete/export | Implemented on existing stores |
| Model Center: Hugging Face search, download progress, cancel, select, delete, rename | Implemented on `hfStore`/`modelStore`; network downloads not exercised in the emulator |
| Import local GGUF file | Helper tests + earlier emulator run (invalid magic, valid import, conflict replace/keep both, delete, load) |
| Hardware-fit estimate before download/load | Pure functions tested; shown as badges |
| Local inference adapter with remote-model block | Unit tests with fake engine; real inference on the emulator with SmolLM2-135M Q4_K_M (earlier run) |
| Coding agent with approval, diff, checkpoint, restore, static checks | Implementation + tests (approve and deny) |
| Project management, path safety, search, diff, checkpoints, `.git` protection | Unit tests |
| Local Git: init, status, stage/unstage/stageAll, diff, commit, log, branches, create/switch | Service tests against real temporary repositories; emulator run of the Git tab (earlier run) |
| Agent Studio CRUD, duplicate, test, persistent history | Implementation + runner tests; not run with a real model on the emulator |
| Built-in local tools | Unit tests |
| MCP client (Streamable HTTP, JSON/SSE, session header, bearer token, HTTPS-only tokens) | Unit tests with fake fetch |
| Document import for text/Markdown/JSON/CSV/code and best-effort PDF | Unit tests; text import exercised in earlier emulator run |
| Document share/export | Implemented and verified on the emulator: Document Center share and Privacy Center export open the Android share sheet with a cache-staged file. Delivery into a specific third-party app and physical-device behaviour were not verified |
| WAV decoding and chunking for Whisper | Unit tests |
| Lexical search and chunking | Unit tests |
| Research Studio fast and deep with real fragments and export | Unit tests + earlier emulator deep run (note, steps, source fragment); 135M model answer quality was weak |
| Workflow Builder with six built-in workflows, conditions and runner | Unit tests + earlier emulator run of “Voorwaardelijke samenvatting” (false → skipped; true → all steps done and result saved) |
| Performance Center and real benchmark | Implementation; estimation/getter tests; not benchmarked on a physical device |
| Privacy Center export, wipe, lock, network log | Implementation + `PocketStore` tests; export/share and wipe not fully verified through the system share sheet |
| PIN app lock with Keychain, PBKDF2 60k, cool-down and restore-safe unlock | Unit tests (`pinHash`, `PocketStore`) + emulator test of enable/lock/wrong/correct/background/disable |
| Settings, About, dark theme, POCKET icons | Implementation; icon generator tests (135) pass |
| Public website and signed APK release | See [WEBSITE.md](WEBSITE.md) and [RELEASE.md](RELEASE.md) |

### Partial or deliberately limited

| Feature | Limit |
| --- | --- |
| PDF analysis | Best-effort text extraction only; scanned/encrypted PDFs and unusual font encodings are not handled; no OCR |
| Image analysis | Only through a vision model in Chat (inherited PocketPal); no local OCR or classification; POCKET agents/workflows do not send images to models |
| Audio import | Only WAV is decoded locally; MP3/M4A must be converted first |
| Voice Studio playback | Recording/transcription/TTS supported; recorded audio cannot be replayed and there is no built-in player for recordings |
| Model downloads | Progress, speed, ETA and cancel/restart; **pause/resume is not implemented** |
| Git transport and advanced operations | Local only: no clone/fetch/pull/push/remote, merge/rebase/cherry-pick/stash; branch switch needs a clean tree |
| Terminal / code execution | No shell or terminal; checks validate JavaScript syntax and JSON only |
| Workflow Builder | List-based step editor with conditions; no node canvas, drag-and-drop or parallel branches |
| MCP | Client to existing HTTPS servers only; no server hosting; no stdio servers |
| Agent tools | Local document tools + MCP tools; no web search, shell or media editing |
| Background tasks | No guaranteed background execution; long generations/downloads run while the app is active |
| App lock | 4–8 digit PIN with PBKDF2 hash in Keychain; no biometric unlock or full-database encryption; forgotten PIN requires clearing app data |
| Remote OpenAI-compatible models | Allowed only in normal chat; POCKET agents/research/workflows/coding refuse remote models |
| Backup and restore | Android cloud backup/transfer is disabled. Privacy Center exports a JSON snapshot, but 1.0.0 has **no in-app import/restore** for that snapshot. Project checkpoints restore project files. |
| Research via internet | Local documents only; no web search or news sources; ungrounded answers are labelled as model knowledge |
| POCKET UI language | POCKET-specific copy is Dutch in 1.0.0 |

### Not included or not feasible on-device

| Feature | Reason |
| --- | --- |
| iOS build | Out of scope for 1.0.0; no macOS/Xcode in the build environment and no iOS testing |
| OpenCode runtime on Android | OpenCode needs a Node/Bun shell, PTY and filesystem runtime; POCKET implements its own mobile coding agent with tools, plan, edits and checks instead |
| Linux shell / terminal | Would require bundling a terminal runtime; not added |
| Running real project test suites | Requires Node/Jest/Gradle runtimes that are not safely available in-app; `run_checks` is compile-only and parse-only |
| Core ML models | PocketPal uses llama.rn/GGUF; Core ML needs per-model `.mlpackage` conversion and a native Swift engine |
| NNAPI/Vulkan as a POCKET backend | Left to the existing llama.rn build; the release is CPU-only and makes no performance promises |
| MCP server hosting on the phone | Android suspends long-running inbound sockets; client-only |
| Biometric lock and full storage encryption | Not implemented; PIN is an access gate, not encryption |
| Unlimited background inference/downloads | Android restricts background processes |
| Video analysis | No video decoder/engine; only images through vision chat and local text/audio/PDF |
| OCR (scanned PDFs/images) | Not included |

## 5. Build and test from source

### Requirements

- Node.js 20+ (used: Node 24), `corepack`, Yarn 1.22.x via the lockfile.
- Ruby for the full test suite (`scripts/__tests__/ios-llama-metal.test.js`).
- JDK 17, Android SDK with compile SDK 37 / build-tools 37.0.0, NDK
  27.3.13750724 and/or 28.2.13676358, CMake 3.22.1/3.30.5.
- Local `.env` (dummy values suffice) and placeholder
  `android/app/google-services.json`; both are local build inputs and must not
  contain real production credentials.
- Release signing: git-ignored `android/keystore.properties` or
  `APP_RELEASE_STORE_*` environment variables. Release builds fail without it.

### Setup and checks

```bash
corepack yarn install --frozen-lockfile
npx patch-package --error-on-fail   # only needed after an --ignore-scripts install

corepack yarn typecheck             # excludes website/ and pocketpal-ai/
corepack yarn lint                  # excludes website/ and pocketpal-ai/
LD_LIBRARY_PATH="$HOME/pocket-toolchains/ruby/lib" \
PATH="$HOME/pocket-toolchains/ruby/bin:$PATH" \
  corepack yarn test --maxWorkers=2 --coverage

cd website && corepack yarn build   # TypeScript + Vite build for the site
```

`tsconfig.json` and `.eslintignore` exclude `website/` because the website is a
separate Vite + React project with its own TypeScript configuration and DOM
types. It is checked by `corepack yarn build` inside `website/`.

Focused POCKET tests:

```bash
corepack yarn jest \
  src/services/pocket/__tests__ \
  src/store/__tests__/PocketStore.test.ts \
  src/utils/__tests__/pinHash.test.ts \
  src/navigation/__tests__/pocketRoutes.test.ts \
  --coverage=false
```

### Android release build

```bash
cd android
ORG_GRADLE_PROJECT_rnllamaBuildFromSource=true \
ORG_GRADLE_PROJECT_rnllamaVariants="rnllama,rnllama_x86_64" \
./gradlew assembleProdRelease --console=plain
```

See [RELEASE.md](RELEASE.md) for signing, verification, checksums and
publishing. Latest test results and exact counts are in
[DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

## 6. Dependencies

The POCKET layer directly adds three dependencies, all MIT:

| Dependency | Version | Licence | Use in POCKET AI |
| --- | --- | --- | --- |
| `fflate` | 0.8.2 | MIT | PDF FlateDecode stream decompression |
| `isomorphic-git` | 1.46.0 | MIT | Local Git in projects (no transport) |
| `@noble/hashes` | 1.8.0 | MIT | PBKDF2-HMAC-SHA256 for PIN hashing and legacy validation |

Key libraries already present in PocketPal or used by the POCKET UI:

| Dependency | Use |
| --- | --- |
| `llama.rn` (0.13.0-rc.11) | Local GGUF inference |
| `whisper.rn` (0.7.4) | Local speech recognition |
| `mobx` / `mobx-react` | `PocketStore` and reactivity |
| `@react-navigation/native` / `stack` | Stack navigation |
| `react-native-svg`, `react-native-linear-gradient` | POCKET icons and gradients |
| `@dr.pogodin/react-native-fs` | Local file storage |
| `@react-native-documents/picker` | File import picker |
| `react-native-keychain` | MCP tokens and PIN hash |
| `react-native-share` | Document export and sharing (existing PocketPal dependency); POCKET stages a cache copy before sharing on Android |
| `hermes` | JS engine in the Android release |

Licence details for the upstream project are in [LICENSES.md](LICENSES.md).
The website dependencies (Vite, React, Tailwind CSS, Framer Motion,
lucide-react, Fontsource) are all free/open source; see `website/package.json`.

## 7. Release 1.0.0

- Package `com.pocketpalai`, version `1.0.0` (versionCode `10000`), minSdk 24
  (Android 7.0), targetSdk 36.
- Two signed ABI APKs: `arm64-v8a` (130,779,810 bytes) and `x86_64`
  (144,230,800 bytes), signed with the POCKET AI release key (RSA 4096, APK
  Signature Scheme v2).
- Public GitHub release: https://github.com/dewijs1509/pocket-ai/releases/tag/v1.0.0
- Public website: https://pocket-ai-w3id0a.freebuff.site
- Not distributed on Google Play. Android shows a warning when installing an
  app from outside the Play Store.
- No iOS build and no production AAB.

## 8. Known limitations and attention points

- **Testing scope.** Automated tests run on Linux; device checks run on an
  Android 15 (API 35) x86_64 emulator with software GPU. No physical ARM phone
  was used. Performance, thermals, real Keychain/Keystore behaviour, hardware
  sensors, microphone/Whisper and system share targets are not validated on
  physical hardware.
- **Small test model.** Real inference on the emulator used
  SmolLM2-135M-Instruct-Q4_K_M, useful to prove the pipeline but weak at
  reasoning and summaries. Answer quality with a larger 1–2 GB model was not
  measured.
- **PIN cost.** PBKDF2 with 60,000 iterations runs in JavaScript and can take a
  noticeable moment on older phones.
- **Deep research** makes several sequential model calls (plan, sub-questions,
  synthesis) and can take minutes on a phone; small-context models may truncate
  later steps.
- **UI polish.** Some POCKET screens use inline styles; ESLint reports style
  warnings but zero errors. POCKET copy is Dutch.
- **Upstream features.** Optional PocketPal Plus, PalsHub and the local API
  server remain in the legacy layer; POCKET AI does not require them. Cloud
  features are unconfigured in the public build.
- **Build inputs.** A clean build needs the local (git-ignored) `.env`,
  dummy `google-services.json`, `android/local.properties` and the
  `react-native-enriched-markdown` postinstall step.

## 9. Licence and trademarks

POCKET AI is released under the [MIT License](../LICENSE). The upstream
copyright notice of PocketPal AI (© 2024 Asghar Ghorbani) is kept in `LICENSE`.
POCKET AI is an independent fork and is not affiliated with or endorsed by
PocketPal AI.
