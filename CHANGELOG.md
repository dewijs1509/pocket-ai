# Changelog

All notable changes to POCKET AI are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [1.0.0] — 2026-12-28

First public Android release. POCKET AI is an independent, Android-only fork of
[PocketPal AI 1.25.1](https://github.com/a-ghorbani/pocketpal-ai) (MIT).

### Added

- **POCKET AI website** with seven pages (`/`, `/features`, `/download`,
  `/changelog`, `/documentation`, `/privacy`, `/about`) and a public 404 page.
  Dark premium design, real Android screenshots, responsive layout, SEO,
  Open Graph, favicon, sitemap, robots.txt and a direct APK download.
- **Public APK distribution** through GitHub Releases:
  `POCKET-AI-1.0.0-arm64-v8a.apk` for Android phones and
  `POCKET-AI-1.0.0-x86_64.apk` for emulators, both signed with the POCKET AI
  release key (RSA 4096, APK Signature Scheme v2).
- **Document Center sharing**: every imported document can be shared or exported
  through the Android share sheet. POCKET stages a short-lived copy in the app
  cache so the Android share provider can read the file.
- **Persistent agent history**: agent runs and their results are stored in the
  app state and survive restarts, together with the last run summary.
- **Security documentation** for release verification, permissions and the
  download SHA-256 checksums.

### Changed

- **Release signing**: production release builds no longer fall back to the
  debug keystore. Signing uses `android/keystore.properties` or the
  `APP_RELEASE_STORE_*` environment variables; a missing key fails the build.
- **Version**: `1.0.0` / versionCode `10000`.
- **ABI split**: the universal fat APK is replaced by two smaller APKs,
  `arm64-v8a` (primary, 130,779,810 bytes) and `x86_64` (144,230,800 bytes).
- **PIN hashing** now uses 60,000 PBKDF2-SHA256 iterations (up from 10,000) with
  a random salt per PIN.
- **Privacy screen and README** now describe the real network behaviour,
  including the jsDelivr device-compatibility rules fetch at startup.
- **About screen** now describes the Android-only release instead of claiming
  iOS support.
- **PocketStore writes** are atomic (temp file + move) and a corrupt JSON store
  is preserved as a timestamped backup before the app starts with clean state.
- **Wipe** also removes agent-linked Pals and local exports.

### Fixed

- Document Center sharing and POCKET export failed on Android with a null-URI
  error because the share provider only exposes the app cache folder. Both now
  copy the file to the app cache before opening the share sheet.
- PIN lock brute-force: repeated wrong attempts now trigger a persistent
  cool-down (30 seconds, growing to a maximum of 5 minutes) and the lock screen
  shows a live countdown with the input disabled.
- PIN lock could trap a user after a restore or missing Keychain entry; the app
  now verifies the stored hash and disables the lock safely when it is absent.
- MCP server creation accepted bearer tokens over plain HTTP; tokens are now
  refused unless the endpoint uses HTTPS.
- Android export in the privacy screen used a path that could not be shared;
  exports now use a `file://` URI.
- The app did not persist agent history; runs are now flushed on state changes
  and when the app moves to the background.
- Clearing local data could leave Pals and exports behind; wipe now removes them.
- Invalid store files were silently overwritten; they are now backed up and a
  storage warning is shown.

### Security

- Android cloud backup and device-to-device transfer are disabled in the
  manifest and excluded by backup rules.
- Release keystore and `android/keystore.properties` are git-ignored and never
  shipped in the source archive or APK assets.
- No API keys or credentials are included in the public APK. `.env` services
  (PalsHub, Firebase, Supabase) are dummy values in the published build and
  disabled by default.

### Known limitations

- Android only. There is no iOS build in this release.
- Research uses local documents only; there is no web search.
- Git Studio is local: init, diff, stage, commit, branch create/switch. There is
  no clone, fetch, pull, push, merge or rebase.
- PDF extraction is best-effort. There is no OCR for scanned PDFs or images.
- The published build uses CPU inference; no Hexagon NPU backend is included.
- Model downloads can be cancelled and restarted, but not paused and resumed.
- Voice Studio decodes only PCM/float WAV locally; recorded audio cannot be
  replayed inside the app and network-labelled TTS voices may use the internet.
- The app fetches a device-compatibility rules file from jsDelivr at startup.
- PIN lock gates access to the app; it does not encrypt the whole database.
- The public build was verified on an Android 15 (API 35) x86_64 emulator.
  Testing on physical ARM phones and Android 7–14 devices remains recommended.

[1.0.0]: https://github.com/dewijs1509/pocket-ai/releases/tag/v1.0.0
