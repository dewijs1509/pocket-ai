import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ExternalLink,
  Plus,
} from 'lucide-react';

import {DownloadPanel} from '../components/DownloadPanel';
import {PageHero} from '../components/PageHero';
import {Reveal} from '../components/Reveal';
import {RELEASE} from '../data/release';

const STEPS = [
  {
    title: 'Download the arm64-v8a APK',
    body: 'Tap “Download APK” above. The file is about 124.7 MB and is served by GitHub Releases. The x86_64 and source files are listed below.',
  },
  {
    title: 'Allow install from this source',
    body: 'Android shows a warning when an app comes from outside Google Play. Allow your browser or file manager to install unknown apps for this one install, then confirm the prompt.',
  },
  {
    title: 'Verify the checksum first',
    body: 'Before installing, compare the SHA-256 of the downloaded file with the value on this page. If it differs, delete the file and download it again from this page or the GitHub release.',
  },
  {
    title: 'Open POCKET AI and load a model',
    body: 'Import a GGUF file in Model Center or download one from Hugging Face, wait for the fit check, then tap Load. Start with a small model if your phone has 4–6 GB of RAM.',
  },
];

const FAQS = [
  {
    q: 'Is POCKET AI on Google Play?',
    a: 'No. Version 1.0.0 is distributed as a signed APK through this website and GitHub Releases. Android will show a warning when you install an app from outside Google Play. Only install the APK if you downloaded it from this page or the official GitHub release and its SHA-256 matches.',
  },
  {
    q: 'Which phones are supported?',
    a: 'The primary APK targets Android 7.0 (API 24) and newer on arm64-v8a phones. It is compiled against target SDK 36. The x86_64 APK is for Android emulators and Intel/AMD devices. Very large models need more RAM than many phones have; check the fit badge in Model Center.',
  },
  {
    q: 'Do I need an account or a subscription?',
    a: 'No. The core workspace needs no account, no subscription and no Play Store dependency. POCKET AI adds no ads and no analytics in its own layer. Model downloads from Hugging Face are optional and depend on the model author’s licence.',
  },
  {
    q: 'Can I import my own GGUF model?',
    a: 'Yes. Put a .gguf file on your phone, open Model Center and choose Import. POCKET AI checks the GGUF magic header, free storage and the file name before copying it into the app’s model folder, and asks what to do if a model with the same name already exists.',
  },
  {
    q: 'Why does Android warn about this APK?',
    a: 'Android warns about apps installed from outside Google Play because they have not been reviewed by Google. POCKET AI is signed with its own release key (RSA 4096, APK Signature Scheme v2). You can inspect the signature with apksigner and verify the file with its SHA-256 checksum.',
  },
  {
    q: 'Does the PIN lock encrypt my data?',
    a: 'No. The PIN protects access to the app. POCKET AI stores a salted PBKDF2-SHA256 hash (60,000 iterations) in the Android Keychain, throttles repeated wrong attempts and disables the lock safely if the Keychain entry disappears after a restore. It is not full database encryption. If you forget your PIN, the only recovery is clearing app data.',
  },
  {
    q: 'Which tools cannot work offline?',
    a: 'The local core works offline: chat with local models, agents using local tools, document-grounded research, Voice Studio, local Git, workflows and documents. Network access is used for the jsDelivr device-rules fetch at startup, Hugging Face model search and downloads, MCP servers you add, feedback sharing and network-labelled system TTS voices. Read the privacy policy for the full picture.',
  },
  {
    q: 'What is not included in version 1.0.0?',
    a: 'There is no iOS build, web research, remote Git (clone/fetch/pull/push), OCR for scanned PDFs, MP3/M4A transcription, Hexagon NPU backend, shell or OpenCode runtime, and no Play Store listing. Testing was done on an Android 15 x86_64 emulator and with the automated test suite; physical ARM phones and Android 7–14 should be checked by early users.',
  },
  {
    q: 'How do I report a bug or a security issue?',
    a: 'Open an issue on the GitHub repository. Include your phone model, Android version, app version (1.0.0, build 10000) and the steps to reproduce. Do not post your PIN, MCP tokens or private documents in an issue.',
  },
];

export function DownloadPage() {
  return (
    <>
      <PageHero
        kicker="Download"
        title={
          <>
            POCKET AI for Android.{' '}
            <span className="serif">Signed and ready.</span>
          </>
        }
        lead="One release-signed APK, no store account and no subscription. Here is the file, the checksum, the install steps and the answers to the questions people ask first."
        meta={
          <>
            <span className="pill pill-mint">Version {RELEASE.version} live</span>
            <span className="pill">{RELEASE.apkSize}</span>
            <span className="pill">{RELEASE.minAndroid}</span>
            <span className="pill">{RELEASE.abi}</span>
            <span className="pill">Release-signed · RSA 4096</span>
          </>
        }
      />

      <section className="section" id="download">
        <div className="shell">
          <Reveal>
            <DownloadPanel verifyHref="#verify" />
          </Reveal>
        </div>
      </section>

      <section className="section-tight !pt-0">
        <div className="shell">
          <div className="download-grid">
            <Reveal>
              <div className="info-card h-full" id="install">
                <span className="kicker kicker-muted">Installation</span>
                <h2>From browser to first chat in four steps.</h2>
                <p>
                  POCKET AI is a direct APK install. The whole flow takes a
                  couple of minutes before you load your first model.
                </p>
                <div className="step-list">
                  {STEPS.map((step, index) => (
                    <div className="step-card" key={step.title}>
                      <span className="step-number">0{index + 1}</span>
                      <div>
                        <h3>{step.title}</h3>
                        <p>{step.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.06}>
              <div className="flex h-full flex-col gap-4">
                <div className="info-card" id="verify">
                  <span className="kicker kicker-muted">Verify</span>
                  <h2>Check the bytes before you install.</h2>
                  <p>
                    The SHA-256 below belongs to the exact arm64-v8a APK on the
                    GitHub release. A download manager or mirror that changes
                    the file will produce a different hash.
                  </p>
                  <pre className="code-block" aria-label="Checksum verification commands">
{`# Linux
sha256sum POCKET-AI-${RELEASE.version}-arm64-v8a.apk

# macOS
shasum -a 256 POCKET-AI-${RELEASE.version}-arm64-v8a.apk

# Expected
${RELEASE.sha256}`}
                  </pre>
                  <div className="callout mt-4">
                    <Check size={15} />
                    <span>
                      <strong>Signature:</strong> APK Signature Scheme v2,
                      RSA 4096, certificate{' '}
                      <code className="break-all">
                        CN=POCKET AI, OU=Android Release, O=POCKET AI, C=NL
                      </code>
                      . Certificate SHA-256:{' '}
                      <code className="break-all">
                        75:9F:73:4C:19:A1:E5:53:36:8E:F4:56:FC:C2:98:2E:FA:DD:72:83:C1:3C:37:BD:4C:3F:5B:39:21:3B:B0:8D
                      </code>
                      .
                    </span>
                  </div>
                  <div className="callout callout-warn">
                    <AlertTriangle size={15} />
                    <span>
                      <strong>Only trust this page and the GitHub release.</strong>{' '}
                      POCKET AI is not on Google Play. Do not install an APK
                      from a mirror or a random file host, even if it uses the
                      same name.
                    </span>
                  </div>
                  <div className="mt-5">
                    <a
                      className="text-link"
                      href={RELEASE.releaseNotesUrl}
                      target="_blank"
                      rel="noopener noreferrer">
                      Open the GitHub release
                      <ArrowUpRight size={13} />
                    </a>
                  </div>
                </div>

                <div className="info-card">
                  <span className="kicker kicker-muted">Compatibility</span>
                  <h2>What the APK expects.</h2>
                  <ul className="check-list">
                    <li>
                      <Check size={14} />
                      <span>Android 7.0 (API 24) or newer; target SDK 36</span>
                    </li>
                    <li>
                      <Check size={14} />
                      <span>arm64-v8a phone for the primary APK</span>
                    </li>
                    <li>
                      <Check size={14} />
                      <span>
                        CPU inference in this build; no Hexagon NPU backend
                      </span>
                    </li>
                    <li>
                      <Check size={14} />
                      <span>
                        Free storage for the APK plus the GGUF model you choose
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="shell">
          <Reveal>
            <div className="info-card" id="files">
              <span className="kicker kicker-muted">Release files</span>
              <h2>Every published asset.</h2>
              <p>
                These files are attached to the public GitHub release. The
                x86_64 build is for emulators and Intel/AMD Android devices;
                phone users should take the arm64-v8a APK.
              </p>
              <div className="table-wrap">
                <table className="pocket-table">
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>Use</th>
                      <th>Size</th>
                      <th>SHA-256</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <a
                          className="text-link"
                          href={RELEASE.downloadUrl}
                          rel="noopener noreferrer">
                          POCKET-AI-{RELEASE.version}-arm64-v8a.apk
                          <ExternalLink size={12} />
                        </a>
                      </td>
                      <td>Android phones (recommended)</td>
                      <td>{RELEASE.apkSize}</td>
                      <td className="break-all font-mono text-[11px]">
                        {RELEASE.sha256}
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <a
                          className="text-link"
                          href={RELEASE.x86Url}
                          rel="noopener noreferrer">
                          POCKET-AI-{RELEASE.version}-x86_64.apk
                          <ExternalLink size={12} />
                        </a>
                      </td>
                      <td>Android emulators / x86_64 devices</td>
                      <td>137.5 MB</td>
                      <td className="break-all font-mono text-[11px]">
                        8304af6baf8173324779266fa8567fc1f2d69017b0d84b83ed5058ad131e73f4
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <a
                          className="text-link"
                          href={RELEASE.sourceUrl}
                          rel="noopener noreferrer">
                          pocket-ai-{RELEASE.version}-source.tar.gz
                          <ExternalLink size={12} />
                        </a>
                      </td>
                      <td>Source snapshot (no build outputs or secrets)</td>
                      <td>24 MB</td>
                      <td className="font-mono text-[11px]">
                        See the GitHub release page
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="!text-[12px] !text-[var(--muted)]">
                Checksums are also listed in the release notes and the README.
                Build outputs are reproducible from source with the bundled
                keystore-independent Gradle configuration; the release signing
                key itself is never published.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="shell">
          <Reveal>
            <div className="section-head">
              <div>
                <span className="kicker">Questions</span>
                <h2 className="section-title">
                  Before you ask.{' '}
                  <span className="serif text-gradient">Answered here.</span>
                </h2>
              </div>
              <p className="section-desc">
                Straight answers about installation, privacy and the limits of
                version 1.0.0. For anything else, open an issue on GitHub.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.05}>
            <div className="faq-list !mt-0">
              {FAQS.map(item => (
                <details className="faq-item" key={item.q}>
                  <summary>
                    {item.q}
                    <Plus size={16} />
                  </summary>
                  <div className="faq-answer">{item.a}</div>
                </details>
              ))}
            </div>
          </Reveal>
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2">
            <a
              className="text-link"
              href={RELEASE.newIssueUrl}
              target="_blank"
              rel="noopener noreferrer">
              Ask a question on GitHub
              <ArrowUpRight size={13} />
            </a>
            <a className="text-link" href="/documentation">
              Read the user documentation
              <ArrowUpRight size={13} />
            </a>
            <a className="text-link" href="/privacy">
              Read the privacy policy
              <ArrowUpRight size={13} />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
