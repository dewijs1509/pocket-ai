import {AlertTriangle, ArrowUpRight, Info, ShieldCheck} from 'lucide-react';

import {PageHero} from '../components/PageHero';
import {Reveal} from '../components/Reveal';
import {RELEASE} from '../data/release';

const TOC = [
  {id: 'overview', label: 'Overview'},
  {id: 'local-data', label: 'Data on your device'},
  {id: 'network', label: 'When data leaves the device'},
  {id: 'permissions', label: 'Android permissions'},
  {id: 'website', label: 'This website'},
  {id: 'retention', label: 'Retention, export & wipe'},
  {id: 'security', label: 'Security measures'},
  {id: 'rights', label: 'Your rights'},
  {id: 'changes', label: 'Changes & contact'},
];

export function PrivacyPage() {
  return (
    <>
      <PageHero
        kicker="Privacy policy"
        title={
          <>
            Private by architecture.{' '}
            <span className="serif">Honest by default.</span>
          </>
        }
        lead="What POCKET AI stores on your Android device, what can leave it, which permissions the APK declares and what this website does — in plain language, without absolute claims we cannot prove."
        meta={
          <>
            <span className="pill pill-violet">Effective December 28, 2026</span>
            <span className="pill">Applies to POCKET AI {RELEASE.version}</span>
            <span className="pill">App and website</span>
          </>
        }
      />

      <section className="section">
        <div className="shell">
          <div className="docs-layout">
            <aside className="docs-toc" aria-label="On this page">
              <p className="toc-title">On this page</p>
              <ul className="toc-list">
                {TOC.map(item => (
                  <li key={item.id}>
                    <a className="toc-link" href={`#${item.id}`}>
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </aside>

            <div className="doc-body">
              <div className="mobile-toc no-scrollbar" aria-label="Sections">
                {TOC.map(item => (
                  <a className="chip-link" href={`#${item.id}`} key={item.id}>
                    {item.label}
                  </a>
                ))}
              </div>

              <article className="doc-section !mt-4" id="overview">
                <h2>
                  <span className="num">01</span>Overview
                </h2>
                <div className="prose-pocket">
                  <p>
                    POCKET AI is an independent, open-source Android app (package{' '}
                    <code>com.pocketpalai</code>) built on PocketPal AI 1.25.1.
                    It is published by the POCKET AI project on GitHub as{' '}
                    <strong>dewijs1509/pocket-ai</strong>. It is not affiliated
                    with or endorsed by PocketPal AI.
                  </p>
                  <p>
                    POCKET AI is designed to work locally: there is no account,
                    no advertising and no analytics SDK in the POCKET layer.
                    Models, chats, documents, projects, agents, workflows and
                    settings stay on your device unless a network feature you
                    use sends them.
                  </p>
                  <div className="callout">
                    <Info size={15} />
                    <span>
                      <strong>“Local-first” is not “offline only”.</strong> The
                      app fetches a small device-compatibility rules file from
                      the jsDelivr CDN at startup, and several optional features
                      use the network. This policy lists every one we know about
                      instead of claiming that nothing ever leaves your phone.
                    </span>
                  </div>
                </div>
              </article>

              <article className="doc-section" id="local-data">
                <h2>
                  <span className="num">02</span>Data stored on your device
                </h2>
                <div className="prose-pocket">
                  <p>
                    POCKET AI stores the following data locally in the app’s
                    private storage area on your Android device:
                  </p>
                  <ul>
                    <li>
                      <strong>POCKET workspace:</strong> preferences, documents
                      and chunks, projects and checkpoints, local Git
                      repositories, transcripts, research notes, benchmarks,
                      agent definitions and history, workflows, MCP server
                      settings (not tokens) and a network log of up to 120
                      events.
                    </li>
                    <li>
                      <strong>Models and chats:</strong> downloaded or imported
                      GGUF model files and chat sessions, kept by the PocketPal
                      layer in the app’s storage.
                    </li>
                    <li>
                      <strong>Android Keychain / Keystore:</strong> MCP bearer
                      tokens and the PIN hash. The PIN itself is never stored.
                    </li>
                  </ul>
                  <p>
                    POCKET data is stored under{' '}
                    <code>Documents/pocket-ai/</code> in the app’s private
                    Documents folder, which is not readable by other apps on
                    modern Android. Android cloud backup and device-to-device
                    transfer are disabled for POCKET AI, so this data is not
                    copied to Google Drive through Android backup.
                  </p>
                  <p>
                    The PIN hash uses PBKDF2-SHA256 with a random salt per PIN
                    and 60,000 iterations. It gates access to the app; it is{' '}
                    <strong>not</strong> full database encryption.
                  </p>
                </div>
              </article>

              <article className="doc-section" id="network">
                <h2>
                  <span className="num">03</span>When data leaves your device
                </h2>
                <div className="prose-pocket">
                  <p>
                    POCKET AI connects to the network only in the situations
                    below. As with any internet request, the destination
                    receives technical data such as your IP address, request
                    headers and time; this is inherent to HTTPS.
                  </p>
                  <div className="table-wrap">
                    <table className="pocket-table">
                      <thead>
                        <tr>
                          <th>Feature</th>
                          <th>When</th>
                          <th>What is sent / received</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Device-compatibility rules</td>
                          <td>Automatically at app startup</td>
                          <td>
                            A request to <code>cdn.jsdelivr.net</code> for a
                            small rules file. No prompts, documents, chats or
                            identifiers are attached.
                          </td>
                        </tr>
                        <tr>
                          <td>Hugging Face</td>
                          <td>When you search or download a model</td>
                          <td>
                            Your search query or model request is sent to
                            Hugging Face; the model file is downloaded to your
                            device. The model author’s licence applies.
                          </td>
                        </tr>
                        <tr>
                          <td>MCP servers</td>
                          <td>When you add or call an MCP server</td>
                          <td>
                            The endpoint you configure receives the MCP request
                            and tool arguments, and can see your IP address.
                            Bearer tokens stay in the Android Keychain and are
                            refused for plain <code>http://</code> endpoints
                            (localhost/private LAN without a token is allowed).
                          </td>
                        </tr>
                        <tr>
                          <td>Feedback</td>
                          <td>When you choose to submit feedback</td>
                          <td>
                            The message you type and optional diagnostic
                            details are sent to the feedback service configured
                            in the app. In this build no live feedback endpoint
                            is configured, so submission does not succeed.
                          </td>
                        </tr>
                        <tr>
                          <td>System text-to-speech</td>
                          <td>When you play a reply with TTS</td>
                          <td>
                            The text to speak is passed to Android’s TTS engine.
                            Voices labelled “network” may send text to Google or
                            another TTS provider; on-device voices do not.
                          </td>
                        </tr>
                        <tr>
                          <td>Web search &amp; page reading (inherited)</td>
                          <td>Only if you explicitly use those PocketPal features</td>
                          <td>
                            The query or page URL you submit is sent to the
                            corresponding provider. POCKET AI’s own Research
                            Studio does not use the web.
                          </td>
                        </tr>
                        <tr>
                          <td>Cloud integrations (inherited)</td>
                          <td>Not available in this build</td>
                          <td>
                            PalsHub, Firebase feedback/sign-in, Supabase and
                            purchases are not configured with production
                            credentials in the published build and do not work
                            as cloud services. The bundled billing permission
                            remains from the PocketPal purchase library.
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p>
                    POCKET AI does not include advertising or analytics tracking
                    in its own layer, does not sell personal data and does not
                    attach your chats or documents to background requests. Some
                    network activity can be limited in the app’s Privacy Center
                    network gate; the startup rules fetch and features you
                    explicitly invoke are the exceptions.
                  </p>
                  <div className="callout callout-warn">
                    <AlertTriangle size={15} />
                    <span>
                      <strong>Third-party services have their own policies.</strong>{' '}
                      Requests to Hugging Face, MCP servers, jsDelivr, Android
                      TTS providers and web features are also governed by those
                      providers’ privacy terms. Only connect MCP servers you
                      trust with the tool arguments you send.
                    </span>
                  </div>
                </div>
              </article>

              <article className="doc-section" id="permissions">
                <h2>
                  <span className="num">04</span>Android permissions
                </h2>
                <div className="prose-pocket">
                  <p>
                    The signed release APK declares the permissions below in its
                    merged manifest. Runtime permissions are requested only
                    when the related feature is used. The list comes from the
                    published APK (<code>aapt2 dump badging</code>), not from
                    intentions.
                  </p>
                  <div className="table-wrap">
                    <table className="pocket-table">
                      <thead>
                        <tr>
                          <th>Permission</th>
                          <th>Why it is declared</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>INTERNET, ACCESS_NETWORK_STATE</td>
                          <td>
                            Optional Hugging Face search and downloads, MCP
                            calls, feedback/web features, jsDelivr startup rules
                            and network status checks.
                          </td>
                        </tr>
                        <tr>
                          <td>RECORD_AUDIO</td>
                          <td>
                            Voice Studio microphone capture. Requested only when
                            you start recording.
                          </td>
                        </tr>
                        <tr>
                          <td>CAMERA</td>
                          <td>
                            Inherited PocketPal image input for vision-capable
                            chat models. Used only when you choose the camera;
                            there is no background capture.
                          </td>
                        </tr>
                        <tr>
                          <td>
                            READ_EXTERNAL_STORAGE, WRITE_EXTERNAL_STORAGE
                          </td>
                          <td>
                            Import and export on Android 9 and older (limited to{' '}
                            <code>maxSdkVersion=28</code>). Newer Android uses
                            the system file picker and share sheet.
                          </td>
                        </tr>
                        <tr>
                          <td>
                            POST_NOTIFICATIONS, FOREGROUND_SERVICE,
                            FOREGROUND_SERVICE_DATA_SYNC,
                            FOREGROUND_SERVICE_MEDIA_PLAYBACK,
                            RUN_USER_INITIATED_JOBS
                          </td>
                          <td>
                            Model download progress and long-running downloads,
                            audio playback and user-started background jobs.
                          </td>
                        </tr>
                        <tr>
                          <td>WAKE_LOCK, VIBRATE, RECEIVE_BOOT_COMPLETED</td>
                          <td>
                            Declared by bundled libraries for keeping the CPU
                            awake during downloads or playback, haptic feedback
                            and rescheduling pending downloads. Not used for
                            advertising or tracking.
                          </td>
                        </tr>
                        <tr>
                          <td>USE_BIOMETRIC, USE_FINGERPRINT</td>
                          <td>
                            Declared by the Keychain library. POCKET AI 1.0.0
                            has no biometric unlock interface.
                          </td>
                        </tr>
                        <tr>
                          <td>com.android.vending.BILLING</td>
                          <td>
                            Bundled with the upstream PocketPal purchase
                            library for optional Plus features. POCKET tools do
                            not require a purchase; the published build has no
                            live billing configuration.
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </article>

              <article className="doc-section" id="website">
                <h2>
                  <span className="num">05</span>This website
                </h2>
                <div className="prose-pocket">
                  <p>
                    The POCKET AI website at{' '}
                    <code>pocket-ai-w3id0a.freebuff.site</code> is a static site
                    hosted on Cloudflare through Freebuff Sites.
                  </p>
                  <ul>
                    <li>
                      <strong>No cookies, analytics or tracking pixels.</strong>{' '}
                      The site has no sign-up forms, newsletter, comments or
                      client-side analytics.
                    </li>
                    <li>
                      <strong>No third-party embeds.</strong> Fonts, scripts and
                      images are served from the site itself. The only external
                      requests are links you choose to click and the APK
                      download.
                    </li>
                    <li>
                      <strong>Server logs.</strong> Cloudflare and the hosting
                      provider may process standard technical data (IP address,
                      user agent, requested path, timestamp) to deliver the site
                      and protect it against abuse, under their own terms.
                    </li>
                    <li>
                      <strong>APK downloads.</strong> The download button points
                      to the public GitHub release{' '}
                      <a
                        href={RELEASE.releaseNotesUrl}
                        target="_blank"
                        rel="noopener noreferrer">
                        v{RELEASE.version}
                        <ArrowUpRight size={11} />
                      </a>
                      . GitHub processes that download under the GitHub Privacy
                      Statement. The website does not proxy or count downloads.
                    </li>
                  </ul>
                </div>
              </article>

              <article className="doc-section" id="retention">
                <h2>
                  <span className="num">06</span>Retention, export &amp; wipe
                </h2>
                <div className="prose-pocket">
                  <p>
                    Local data stays on your device until you delete it. The
                    project does not operate a user database, so there is no
                    server-side copy of your chats, documents or models to
                    delete.
                  </p>
                  <ul>
                    <li>
                      <strong>Delete individual items</strong> in Chat, Model
                      Center, Document Center, Workspace, Agents, Research or
                      Workflows.
                    </li>
                    <li>
                      <strong>Export</strong> in the Privacy Center writes a
                      JSON snapshot of POCKET workspace data and opens Android’s
                      share sheet. It includes MCP server settings but strips
                      bearer tokens; it does not include models or chat history.
                    </li>
                    <li>
                      <strong>Wipe POCKET data</strong> removes documents,
                      projects and checkpoints, transcripts, research notes,
                      benchmarks, custom agents and workflows, MCP servers and
                      their Keychain tokens, linked agent Pals and local export
                      files. Models and chat history are managed separately and
                      are not removed by this wipe.
                    </li>
                    <li>
                      <strong>Uninstalling the app</strong> or clearing its
                      data in Android Settings removes the app’s local storage,
                      including the Keychain entries it created.
                    </li>
                  </ul>
                  <p>
                    Third-party services you contacted (for example Hugging Face
                    or an MCP server) retain request logs under their own
                    policies. This website keeps no user database.
                  </p>
                </div>
              </article>

              <article className="doc-section" id="security">
                <h2>
                  <span className="num">07</span>Security measures
                </h2>
                <div className="prose-pocket">
                  <ul>
                    <li>
                      Android cloud backup and device transfer are disabled in
                      the manifest and backup rules.
                    </li>
                    <li>
                      POCKET store files are written atomically. A corrupt store
                      is preserved as a timestamped backup and the app shows a
                      storage warning instead of silently overwriting it.
                    </li>
                    <li>
                      App lock uses PBKDF2-SHA256 (60,000 iterations, random
                      salt) stored in the Android Keychain, with a persistent
                      cool-down after repeated wrong attempts. If the Keychain
                      entry is missing after a restore, the lock disables itself
                      instead of locking you out permanently.
                    </li>
                    <li>
                      MCP bearer tokens never travel over plain HTTP and are not
                      written to the JSON store or exports.
                    </li>
                    <li>
                      Release builds fail if the release keystore is missing.
                      The published APK is signed with the POCKET AI release key
                      (RSA 4096, APK Signature Scheme v2); the keystore and its
                      passwords are not in the repository, the APK or the source
                      archive.
                    </li>
                    <li>
                      Source exports and the public repository are checked for
                      secrets; no production API keys are included in the APK.
                    </li>
                  </ul>
                  <p>
                    No method is perfectly secure. You are responsible for your
                    device lock screen, your models and the documents you
                    import, and for the MCP servers and other services you
                    choose to connect.
                  </p>
                </div>
              </article>

              <article className="doc-section" id="rights">
                <h2>
                  <span className="num">08</span>Your rights
                </h2>
                <div className="prose-pocket">
                  <p>
                    Depending on where you live (for example the EEA/UK under
                    GDPR or California under CCPA/CPRA), you may have rights to
                    access, correct, delete or restrict processing of personal
                    data and to object to certain processing. POCKET AI is
                    designed so that you can exercise most of these rights
                    directly:
                  </p>
                  <ul>
                    <li>
                      Access and portability: use Export in the Privacy Center.
                    </li>
                    <li>
                      Erasure: delete items in the app, wipe POCKET data, or
                      clear app data/uninstall the app.
                    </li>
                    <li>
                      No sale or sharing: POCKET AI does not sell personal data
                      and has no advertising analytics to opt out of.
                    </li>
                  </ul>
                  <p>
                    For the website or GitHub release, requests can be sent
                    through the{' '}
                    <a
                      href={RELEASE.newIssueUrl}
                      target="_blank"
                      rel="noopener noreferrer">
                      GitHub issue tracker
                      <ArrowUpRight size={11} />
                    </a>
                    . Do not include personal data, PINs, tokens or private
                    documents in a public issue.
                  </p>
                  <p>
                    POCKET AI is not directed at children under 13. Because the
                    app has no accounts and the project runs no user database,
                    we do not knowingly collect personal data from children.
                  </p>
                </div>
              </article>

              <article className="doc-section" id="changes">
                <h2>
                  <span className="num">09</span>Changes &amp; contact
                </h2>
                <div className="prose-pocket">
                  <p>
                    This policy applies to POCKET AI 1.0.0 and the website as
                    published on December 28, 2026. When a release changes how
                    data is handled, this page and{' '}
                    <a href="/changelog">the changelog</a> will be updated with
                    a new effective date.
                  </p>
                  <p>
                    Questions, corrections or security reports: open an issue in
                    the{' '}
                    <a
                      href={RELEASE.issuesUrl}
                      target="_blank"
                      rel="noopener noreferrer">
                      POCKET AI repository
                      <ArrowUpRight size={11} />
                    </a>
                    . For security issues, describe the impact without
                    publishing exploit details or private data.
                  </p>
                  <div className="callout">
                    <ShieldCheck size={15} />
                    <span>
                      <strong>Plain-language version:</strong> your models,
                      chats and documents live on your phone. The app checks a
                      small rules file at startup. It goes online when you
                      choose Hugging Face, MCP, feedback or network voices.
                      There is no account, no ads, no analytics, and no
                      server-side copy of your workspace.
                    </span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
