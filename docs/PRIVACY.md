# POCKET AI — Privacy Policy

**Effective date:** December 28, 2026  
**Applies to:** POCKET AI 1.0.0 (Android, package `com.pocketpalai`) and the
website at `https://pocket-ai-w3id0a.freebuff.site`  
**Published by:** the POCKET AI project on GitHub
(`dewijs1509/pocket-ai`)

This document is the source text behind the public policy at
[`/privacy`](https://pocket-ai-w3id0a.freebuff.site/privacy). If the two ever
differ, the public page and a later effective date win.

## 1. Overview

POCKET AI is an independent, open-source Android app built on PocketPal AI
1.25.1. It is not affiliated with or endorsed by PocketPal AI.

POCKET AI is designed to work locally: there is no account, no advertising and
no analytics SDK in the POCKET layer. Models, chats, documents, projects,
agents, workflows and settings stay on your device unless a network feature you
use sends them.

> **“Local-first” is not “offline only”.** The app fetches a small
> device-compatibility rules file from the jsDelivr CDN at startup, and several
> optional features use the network. This policy lists every one we know about
> instead of claiming that nothing ever leaves your phone.

## 2. Data stored on your device

POCKET AI stores the following data locally in the app’s private storage area
on your Android device:

- **POCKET workspace:** preferences, documents and chunks, projects and
  checkpoints, local Git repositories, transcripts, research notes, benchmarks,
  agent definitions and history, workflows, MCP server settings (not tokens)
  and a network log of up to 120 events.
- **Models and chats:** downloaded or imported GGUF model files and chat
  sessions, kept by the PocketPal layer in the app’s storage.
- **Android Keychain / Keystore:** MCP bearer tokens and the PIN hash. The PIN
  itself is never stored.

POCKET data is stored under `Documents/pocket-ai/` in the app’s private
Documents folder, which is not readable by other apps on modern Android.
Android cloud backup and device-to-device transfer are disabled for POCKET AI
(`android:allowBackup="false"`, `android:fullBackupContent="false"` and backup
rules that exclude the app), so this data is not copied to Google Drive through
Android backup.

The PIN hash uses PBKDF2-SHA256 with a random salt per PIN and 60,000
iterations. It gates access to the app; it is **not** full database encryption.

## 3. When data leaves your device

POCKET AI connects to the network only in the situations below. As with any
internet request, the destination receives technical data such as your IP
address, request headers and time; this is inherent to HTTPS.

| Feature | When | What is sent / received |
| --- | --- | --- |
| Device-compatibility rules | Automatically at app startup | A request to `cdn.jsdelivr.net` for a small rules file. No prompts, documents, chats or identifiers are attached. |
| Hugging Face | When you search or download a model | Your search query or model request is sent to Hugging Face; the model file is downloaded to your device. The model author’s licence applies. |
| MCP servers | When you add or call an MCP server | The endpoint you configure receives the MCP request and tool arguments, and can see your IP address. Bearer tokens stay in the Android Keychain and are refused for plain `http://` endpoints (localhost/private LAN without a token is allowed). |
| Feedback | When you choose to submit feedback | The message you type and optional diagnostic details would be sent to the feedback service configured in the app. In this build no live feedback endpoint is configured, so submission does not succeed. |
| System text-to-speech | When you play a reply with TTS | The text to speak is passed to Android’s TTS engine. Voices labelled “network” may send text to Google or another TTS provider; on-device voices do not. |
| Web search & page reading (inherited from PocketPal) | Only if you explicitly use those PocketPal features | The query or page URL you submit is sent to the corresponding provider. POCKET AI’s own Research Studio does not use the web. |
| Cloud integrations (inherited from PocketPal) | Not available in this build | PalsHub, Firebase feedback/sign-in, Supabase and purchases are not configured with production credentials in the published build and do not work as cloud services. The bundled billing permission remains from the PocketPal purchase library. |

POCKET AI does not include advertising or analytics tracking in its own layer,
does not sell personal data and does not attach your chats or documents to
background requests. Some network activity can be limited in the app’s Privacy
Center network gate; the startup rules fetch and features you explicitly invoke
are the exceptions.

> **Third-party services have their own policies.** Requests to Hugging Face,
> MCP servers, jsDelivr, Android TTS providers and web features are also
> governed by those providers’ privacy terms. Only connect MCP servers you
> trust with the tool arguments you send.

### Release checks

- The public arm64-v8a and x86_64 APKs contain no production API keys. The
  build-time `.env` values are placeholders and the related cloud features are
  disabled.
- The keystore and `android/keystore.properties` are not part of the source
  repository, the source archive or the APK.
- A corrupt store file is preserved as a timestamped local backup instead of
  being overwritten; it stays on your device until you delete it.

## 4. Android permissions

The signed release APK declares the permissions below in its merged manifest.
This list was read from the published arm64-v8a APK with
`aapt2 dump permissions`. Runtime permissions are requested only when the
related feature is used.

| Permission | Why it is declared |
| --- | --- |
| `INTERNET`, `ACCESS_NETWORK_STATE` | Optional Hugging Face search and downloads, MCP calls, feedback/web features, jsDelivr startup rules and network status checks. |
| `RECORD_AUDIO` | Voice Studio microphone capture. Requested only when you start recording. |
| `CAMERA` | Inherited PocketPal image input for vision-capable chat models. Used only when you choose the camera; there is no background capture. |
| `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` (`maxSdkVersion=28`) | Import and export on Android 9 and older. Newer Android uses the system file picker and share sheet. |
| `POST_NOTIFICATIONS`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `RUN_USER_INITIATED_JOBS` | Model download progress and long-running downloads, audio playback and user-started background jobs. |
| `WAKE_LOCK`, `VIBRATE`, `RECEIVE_BOOT_COMPLETED` | Declared by bundled libraries for keeping the CPU awake during downloads or playback, haptic feedback and rescheduling pending downloads. Not used for advertising or tracking. |
| `USE_BIOMETRIC`, `USE_FINGERPRINT` | Declared by the Keychain library. POCKET AI 1.0.0 has no biometric unlock interface. |
| `com.android.vending.BILLING` | Bundled with the upstream PocketPal purchase library for optional Plus features. POCKET tools do not require a purchase; the published build has no live billing configuration. |
| `com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE`, `com.pocketpalai.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | Added automatically by AndroidX / Google Play libraries at manifest merge time. The app does not use install-referrer data for analytics. |

No permission is requested for location, contacts, SMS, call logs or calendar.

## 5. This website

The POCKET AI website at `pocket-ai-w3id0a.freebuff.site` is a static site
hosted on Cloudflare through Freebuff Sites.

- **No cookies, analytics or tracking pixels.** The site has no sign-up forms,
  newsletter, comments or client-side analytics. The production HTML loads no
  analytics script.
- **No third-party embeds.** Fonts, scripts and images are served from the site
  itself. The only external requests are links you choose to click and the APK
  download.
- **Server logs.** Cloudflare and the hosting provider may process standard
  technical data (IP address, user agent, requested path, timestamp) to deliver
  the site and protect it against abuse, under their own terms.
- **APK downloads.** The download button points to the public GitHub release
  v1.0.0 (`github.com/dewijs1509/pocket-ai/releases`). GitHub processes that
  download under the GitHub Privacy Statement. The website does not proxy or
  count downloads.

## 6. Retention, export & wipe

Local data stays on your device until you delete it. The project does not
operate a user database, so there is no server-side copy of your chats,
documents or models to delete.

- **Delete individual items** in Chat, Model Center, Document Center,
  Workspace, Agents, Research or Workflows.
- **Export** in the Privacy Center writes a JSON snapshot of POCKET workspace
  data and opens Android’s share sheet. It includes MCP server settings but
  strips bearer tokens; it does not include models or chat history.
- **Wipe POCKET data** removes documents, projects and checkpoints,
  transcripts, research notes, benchmarks, custom agents and workflows, MCP
  servers and their Keychain tokens, linked agent Pals and local export files.
  Models and chat history are managed separately and are not removed by this
  wipe.
- **Uninstalling the app** or clearing its data in Android Settings removes the
  app’s local storage, including the Keychain entries it created.

Third-party services you contacted (for example Hugging Face or an MCP server)
retain request logs under their own policies. This website keeps no user
database.

## 7. Security measures

- Android cloud backup and device transfer are disabled in the manifest and
  backup rules.
- POCKET store files are written atomically. A corrupt store is preserved as a
  timestamped backup and the app shows a storage warning instead of silently
  overwriting it.
- App lock uses PBKDF2-SHA256 (60,000 iterations, random salt) stored in the
  Android Keychain, with a persistent cool-down after repeated wrong attempts
  (30 seconds, growing to 5 minutes). If the Keychain entry is missing after a
  restore, the lock verifies this and disables itself instead of locking you
  out permanently.
- MCP bearer tokens never travel over plain HTTP and are not written to the JSON
  store or exports.
- Release builds fail if the release keystore is missing. The published APK is
  signed with the POCKET AI release key (RSA 4096, APK Signature Scheme v2);
  certificate SHA-256:
  `75:9F:73:4C:19:A1:E5:53:36:8E:F4:56:FC:C2:98:2E:FA:DD:72:83:C1:3C:37:BD:4C:3F:5B:39:21:3B:B0:8D`.
  The keystore and its passwords are not in the repository, the APK or the
  source archive.
- Source exports and the public repository are checked for secrets; no
  production API keys are included in the APK.

No method is perfectly secure. You are responsible for your device lock
screen, your models and the documents you import, and for the MCP servers and
other services you choose to connect.

## 8. Your rights

Depending on where you live (for example the EEA/UK under GDPR or California
under CCPA/CPRA), you may have rights to access, correct, delete or restrict
processing of personal data and to object to certain processing. POCKET AI is
designed so that you can exercise most of these rights directly:

- **Access and portability:** use Export in the Privacy Center.
- **Erasure:** delete items in the app, wipe POCKET data, or clear app
  data/uninstall the app.
- **No sale or sharing:** POCKET AI does not sell personal data and has no
  advertising analytics to opt out of.

For the website or GitHub release, requests can be sent through the
[GitHub issue tracker](https://github.com/dewijs1509/pocket-ai/issues/new). Do
not include personal data, PINs, tokens or private documents in a public issue.

POCKET AI is not directed at children under 13. Because the app has no accounts
and the project runs no user database, we do not knowingly collect personal
data from children.

## 9. Changes & contact

This policy applies to POCKET AI 1.0.0 and the website as published on December
28, 2026. When a release changes how data is handled, the public page and the
[changelog](../CHANGELOG.md) will be updated with a new effective date.

Questions, corrections or security reports: open an issue in the
[POCKET AI repository](https://github.com/dewijs1509/pocket-ai/issues). For
security issues, describe the impact without publishing exploit details or
private data.

> **Plain-language version:** your models, chats and documents live on your
> phone. The app checks a small rules file at startup. It goes online when you
> choose Hugging Face, MCP, feedback or network voices. There is no account, no
> ads, no analytics, and no server-side copy of your workspace.
