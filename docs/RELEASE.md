# POCKET AI — Release Guide

This document describes how POCKET AI 1.0.0 is built, signed, verified and
published. It applies to the Android-only release; there is no iOS build.

## 1. Published release at a glance

| Item | Value |
| --- | --- |
| Version | `1.0.0` |
| Version code | `10000` |
| Package | `com.pocketpalai` |
| Release date | 2026-12-28 |
| Minimum Android | 7.0 (API 24) |
| Target SDK | 36 |
| Base | PocketPal AI 1.25.1 (MIT, commit `596dd90`) + POCKET layer |
| GitHub release | https://github.com/dewijs1509/pocket-ai/releases/tag/v1.0.0 |
| Website | https://pocket-ai-w3id0a.freebuff.site |
| Download page | https://pocket-ai-w3id0a.freebuff.site/download |

### Assets

| Asset | ABI | Size | SHA-256 |
| --- | --- | --- | --- |
| `POCKET-AI-1.0.0-arm64-v8a.apk` | `arm64-v8a` only | 130,779,810 bytes (124.7 MiB) | `58cf737111c5d26a4299408fee32b6acd7e326351c66dc3de76368effb8e9192` |
| `POCKET-AI-1.0.0-x86_64.apk` | `x86_64` only | 144,230,800 bytes (137.5 MiB) | `8304af6baf8173324779266fa8567fc1f2d69017b0d84b83ed5058ad131e73f4` |
| `pocket-ai-1.0.0-source.tar.gz` | source archive | see release page | see release page / `website/src/data/release.ts` |

Asset download URL pattern:
`https://github.com/dewijs1509/pocket-ai/releases/download/v1.0.0/<asset>`.

The `arm64-v8a` APK is the primary download for Android phones. The `x86_64`
APK exists for Android emulators and x86_64 devices; it has the same version,
package and signature.

### Signing certificate

- Scheme: APK Signature Scheme v2 (verified with `apksigner verify`).
- Key: RSA 4096.
- Certificate DN: `CN=POCKET AI, OU=Android Release, O=POCKET AI, C=NL`.
- Certificate SHA-256:
  `75:9F:73:4C:19:A1:E5:53:36:8E:F4:56:FC:C2:98:2E:FA:DD:72:83:C1:3C:37:BD:4C:3F:5B:39:21:3B:B0:8D`.

The release keystore and `android/keystore.properties` are **git-ignored** and
must never be committed, pasted into chat, uploaded to a release or included in
a source archive. Losing the keystore means future updates cannot be installed
as an in-place upgrade over 1.0.0.

## 2. Signing configuration

`android/app/build.gradle` reads release signing from either:

1. `android/keystore.properties` with `storeFile`, `storePassword`, `keyAlias`
   and `keyPassword`, or
2. the environment variables `APP_RELEASE_STORE_FILE`,
   `APP_RELEASE_STORE_PASSWORD`, `APP_RELEASE_KEY_ALIAS` and
   `APP_RELEASE_KEY_PASSWORD` (wired through Gradle project properties).

`storeFile` may be absolute or relative to `android/app`. Release builds are
**fail-closed**: if no complete signing configuration is present, the
`assembleProdRelease` task fails. There is no fallback to the debug keystore.
Never change that.

## 3. Build

### Prerequisites

- Node.js 20+ (used: Node 24), `corepack`, Yarn 1.22.x via the lockfile.
- Ruby (needed only for the full test suite; portable Ruby 4.1.0 was used here).
- JDK 17.
- Android SDK with compile SDK 37, build-tools 37.0.0, platform-tools, and NDK
  27.3.13750724 and/or 28.2.13676358, plus CMake 3.22.1/3.30.5.
- A local `.env` (dummy values are sufficient; see `.env.example`) and a
  placeholder `android/app/google-services.json`. Both are local build inputs;
  never put real production keys in the public repository or APK.
- Installed JS dependencies: `corepack yarn install --frozen-lockfile`. If they
  were installed with `--ignore-scripts`, apply the patches once with
  `npx patch-package --error-on-fail`.

### Command

```bash
export JAVA_HOME="$HOME/pocket-toolchains/jdk"
export ANDROID_HOME="$HOME/pocket-toolchains/android-sdk"
export GRADLE_USER_HOME="$HOME/pocket-toolchains/gradle-home"

cd android
ORG_GRADLE_PROJECT_rnllamaBuildFromSource=true \
ORG_GRADLE_PROJECT_rnllamaVariants="rnllama,rnllama_x86_64" \
./gradlew assembleProdRelease --console=plain
```

Notes:

- `llama.rn` is built from source **CPU-only**. The Hexagon NPU backend is not
  included because the Hexagon SDK is not installed. The ABI split is produced
  by the `prod` flavor; the output directory is
  `android/app/build/outputs/apk/prod/release/`.
- The variant allow-list limits the native build to the two target ABIs.
- A clean release build took about 4m34s in the 4-vCPU build VM; a cold build
  with all native sources takes considerably longer.
- Outputs:
  - `app-prod-arm64-v8a-release.apk`
  - `app-prod-x86_64-release.apk`

### Build outputs to publish

Copy (or upload) the outputs under the public asset names:

```text
POCKET-AI-1.0.0-arm64-v8a.apk   <- app-prod-arm64-v8a-release.apk
POCKET-AI-1.0.0-x86_64.apk      <- app-prod-x86_64-release.apk
```

## 4. Verify before publishing

```bash
BT="$ANDROID_HOME/build-tools/37.0.0"
APK=android/app/build/outputs/apk/prod/release/app-prod-arm64-v8a-release.apk

# Signature and certificate
"$BT/apksigner" verify --verbose --print-certs "$APK"

# Alignment (16 KB page size compatible, uncompressed libs 4-byte aligned)
"$BT/zipalign" -c -P 16 4 "$APK"

# Package, version, ABI, permissions
"$BT/aapt2" dump badging "$APK" | grep -E "^(package:|sdkVersion:|targetSdkVersion:|native-code:)"
"$BT/aapt2" dump permissions "$APK"

# Checksums
sha256sum "$APK"
stat -c '%s %n' "$APK"
```

Checks performed for 1.0.0:

- `apksigner verify --verbose --print-certs`: **Verifies**, v2 scheme `true`,
  RSA 4096, certificate DN and SHA-256 match the release keystore.
- `zipalign -c -P 16 4`: **OK**.
- The arm64-v8a APK contains only `arm64-v8a` native libraries.
- Manifest: `allowBackup=false`, `fullBackupContent=false`,
  `dataExtractionRules` present.
- Permissions match the table in [PRIVACY.md](PRIVACY.md).
- After uploading, the arm64-v8a asset was downloaded again through the public
  GitHub URL and through the website link: HTTP 200, 130,779,810 bytes,
  SHA-256 matched the local signed APK, and `cmp` confirmed the bytes were
  identical.

## 5. Publish the GitHub release

The release `v1.0.0` was created on `dewijs1509/pocket-ai` with a release body
containing highlights, the asset table, checksums, certificate fingerprint,
install steps, limitations and the website URL.

### Automated asset upload workflow

[`.github/workflows/publish-release-assets.yml`](../.github/workflows/publish-release-assets.yml)
publishes the APK assets and the source archive through
`gh release upload`. It exists because the release-asset integration used while
preparing 1.0.0 could not read local files.

Workflow inputs (`workflow_dispatch`):

- `arm64_pages` — URL(s) of a file-sharing page that serves the arm64-v8a APK
- `x86_pages` — same for the x86_64 APK
- `source_page` — same for the source archive (optional if already uploaded)
- `source_sha256` — expected SHA-256 of the source archive (optional)

The workflow downloads from the page links, verifies the SHA-256 against the
expected value, re-uploads the assets to the `v1.0.0` release with `gh release
upload --clobber`, and prints the resulting checksums. Run it from the GitHub
**Actions** tab or dispatch it with:

```bash
gh workflow run publish-release-assets.yml -f arm64_pages='<url>' \
  -f x86_pages='<url>' -f source_page='<url>' -f source_sha256='<sha256>'
```

For a future release, change the tag/asset names in the workflow and the
release metadata in `website/src/data/release.ts`.

### Source archive

The source archive `pocket-ai-1.0.0-source.tar.gz` contains the repository
without `node_modules`, build outputs, `.env`, `android/keystore.properties`,
the keystore, QA artefacts or the `pocketpal-ai/` upstream reference clone. It
includes the website source and documentation. Never add secrets or the
keystore to the archive; verify the file list before upload.

## 6. Update and deploy the website

All release facts (version, size, SHA-256, download URLs, release notes link,
source archive link) live in `website/src/data/release.ts`. After a new release:

1. Update `website/src/data/release.ts` with the real asset size, SHA-256 and
   URLs from the verified upload.
2. Update `website/scripts/generate-html.mjs` metadata if the release date or
   versions changed, and update changelog/docs content.
3. Build: `cd website && corepack yarn build`.
4. Deploy the preview, verify routes and the download URL, then deploy
   production and publish it. See [WEBSITE.md](WEBSITE.md).

## 7. Publishing checklist

- [ ] Release keystore available locally; build fails without it.
- [ ] `assembleProdRelease` succeeds and both ABI APKs exist.
- [ ] `apksigner verify` and `zipalign -c -P 16 4` pass.
- [ ] Permissions and manifest backup flags checked with `aapt2`.
- [ ] SHA-256 and byte size recorded in README, CHANGELOG, release notes and
      `website/src/data/release.ts`.
- [ ] Assets uploaded to the correct GitHub tag and the public URLs return 200
      with the expected size and checksum.
- [ ] No keystore, `keystore.properties`, `.env`, API keys or personal data in
      the repository, archive or APK.
- [ ] Typecheck, lint, Jest coverage and website build pass; results recorded
      in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).
- [ ] Production website verified: all routes, 404, manifest, OG image,
      robots, sitemap, security headers, APK download, mobile layout and
      console.

## 8. Rollback

If a website deployment is faulty, redeploy the previous build from the
`website/` source to the preview environment, verify it, then deploy and
publish production again. GitHub release assets can be re-uploaded from the
local verified APKs; never replace a published asset with a different binary
under the same version and checksum.
