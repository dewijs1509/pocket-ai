import {useEffect, useState} from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Info,
  ShieldCheck,
} from 'lucide-react';

import {PageHero} from '../components/PageHero';
import {Reveal} from '../components/Reveal';
import {RELEASE} from '../data/release';

const SECTIONS = [
  {id: 'getting-started', label: 'Getting started'},
  {id: 'models', label: 'Models & GGUF import'},
  {id: 'chat', label: 'Chat & modes'},
  {id: 'agents', label: 'Agents & tools'},
  {id: 'research', label: 'Research Studio'},
  {id: 'voice', label: 'Voice Studio'},
  {id: 'documents', label: 'Document Center'},
  {id: 'git-coding', label: 'Git & Coding Workspace'},
  {id: 'workflows', label: 'Workflow Automation'},
  {id: 'privacy-pin', label: 'Privacy, PIN & data'},
  {id: 'troubleshooting', label: 'Troubleshooting & limits'},
];

export function DocumentationPage() {
  const [active, setActive] = useState(SECTIONS[0].id);

  useEffect(() => {
    const elements = SECTIONS.map(section =>
      document.getElementById(section.id),
    ).filter((element): element is HTMLElement => element !== null);

    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        if (visible?.target.id) {
          setActive(visible.target.id);
        }
      },
      {rootMargin: '-110px 0px -68% 0px', threshold: 0},
    );

    elements.forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <PageHero
        kicker="Documentation"
        title={
          <>
            A field guide to{' '}
            <span className="serif">POCKET AI.</span>
          </>
        }
        lead="How to install the app, load your first local model and get real work done with chat, agents, research, voice, documents, Git and workflows — plus the limits you should know."
        meta={
          <>
            <span className="pill pill-violet">User guide</span>
            <span className="pill">Version {RELEASE.version}</span>
            <span className="pill">Android 7.0+</span>
            <span className="pill">12 min read</span>
          </>
        }
      />

      <section className="section">
        <div className="shell">
          <div className="docs-layout">
            <aside className="docs-toc" aria-label="On this page">
              <p className="toc-title">On this page</p>
              <ul className="toc-list">
                {SECTIONS.map(section => (
                  <li key={section.id}>
                    <a
                      className={`toc-link${active === section.id ? ' is-active' : ''}`}
                      href={`#${section.id}`}>
                      {section.label}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-6 border-t border-[var(--line)] pt-5">
                <p className="toc-title">Release</p>
                <div className="flex flex-col gap-2">
                  <a className="toc-link !border-0 !p-0" href="/download">
                    Download v{RELEASE.version}
                  </a>
                  <a className="toc-link !border-0 !p-0" href="/changelog">
                    Changelog
                  </a>
                  <a className="toc-link !border-0 !p-0" href="/privacy">
                    Privacy policy
                  </a>
                </div>
              </div>
            </aside>

            <div className="doc-body">
              <div className="mobile-toc no-scrollbar" aria-label="Sections">
                {SECTIONS.map(section => (
                  <a
                    className={`chip-link${active === section.id ? ' !border-[rgba(196,181,253,0.4)] !text-white' : ''}`}
                    href={`#${section.id}`}
                    key={section.id}>
                    {section.label}
                  </a>
                ))}
              </div>

              <article className="doc-section !mt-4" id="getting-started">
                <h2>
                  <span className="num">01</span>Getting started
                </h2>
                <div className="prose-pocket">
                  <p>
                    POCKET AI is an Android app that runs a complete AI
                    workspace on your phone. The first launch does not ask you
                    to create an account or sign in. You need the APK, a few
                    hundred megabytes of free storage and a GGUF model that fits
                    your device.
                  </p>
                  <h3>Install the APK</h3>
                  <ol>
                    <li>
                      Download the arm64-v8a APK from the{' '}
                      <a href="/download">download page</a> and compare its
                      SHA-256 checksum.
                    </li>
                    <li>
                      Open the file. Android will ask you to allow installs from
                      your browser or file manager; this is the normal warning
                      for apps outside Google Play.
                    </li>
                    <li>
                      Launch <strong>POCKET AI</strong>. The Home screen shows
                      your active model, storage, hardware and quick actions.
                    </li>
                    <li>
                      Open <strong>Model Center</strong> and either import a
                      GGUF file from your phone or download a model from Hugging
                      Face. When it is ready, tap <strong>Load</strong>.
                    </li>
                  </ol>
                  <h3>Pick a sensible first model</h3>
                  <p>
                    The published build uses CPU inference. A small 0.5–1.5 GB
                    quantised model is the right starting point on most phones;
                    a 135M model is useful for checking that the pipeline works,
                    but its answer quality is limited. Model Center shows the
                    size, quantisation and a hardware-fit badge before you load.
                  </p>
                  <div className="callout">
                    <Info size={15} />
                    <span>
                      <strong>No account, no subscription.</strong> The core
                      workspace is free and works without signing in. The
                      optional model downloads and MCP servers are the only
                      features that need a network connection.
                    </span>
                  </div>
                </div>
              </article>

              <article className="doc-section" id="models">
                <h2>
                  <span className="num">02</span>Models &amp; GGUF import
                </h2>
                <div className="prose-pocket">
                  <p>
                    Model Center is the single place to discover, import, load
                    and remove local models. POCKET AI uses the PocketPal model
                    manager and the <code>llama.rn</code> inference engine.
                  </p>
                  <h3>Import a GGUF file</h3>
                  <ol>
                    <li>
                      Copy a <code>.gguf</code> file to your phone, then open{' '}
                      <strong>Model Center → Import</strong>.
                    </li>
                    <li>
                      POCKET AI copies the file into the app’s local model
                      folder, validates the GGUF magic header and checks free
                      storage.
                    </li>
                    <li>
                      If a model with the same name already exists, choose{' '}
                      <strong>Replace</strong>, <strong>Keep both</strong> or{' '}
                      <strong>Cancel</strong>. The old file is removed only
                      after the new copy is valid.
                    </li>
                  </ol>
                  <h3>Search Hugging Face</h3>
                  <p>
                    The Model Center search queries the Hugging Face catalogue
                    for GGUF models. You can start a download, follow its
                    progress and cancel it. Downloads can be started again, but
                    they cannot be paused and resumed mid-transfer. Downloads
                    and search requests go to Hugging Face only when you use
                    them.
                  </p>
                  <h3>Fit, load and remove</h3>
                  <ul>
                    <li>
                      <strong>Suitable / Limited / Not recommended</strong>{' '}
                      badges are estimates based on model size and your
                      device’s memory. They are guidance, not a guarantee.
                    </li>
                    <li>
                      Only one model is active at a time for POCKET tools. Tap a
                      model to load it or switch to it.
                    </li>
                    <li>
                      Deleting a model removes its local file and frees the
                      space; it does not touch your chats or documents.
                    </li>
                  </ul>
                  <div className="callout callout-warn">
                    <AlertTriangle size={15} />
                    <span>
                      <strong>Memory matters.</strong> Close other heavy apps
                      before loading a large model. If loading fails or the app
                      is killed, choose a smaller quantisation (for example
                      Q4_K_M) or a smaller model.
                    </span>
                  </div>
                </div>
              </article>

              <article className="doc-section" id="chat">
                <h2>
                  <span className="num">03</span>Chat &amp; modes
                </h2>
                <div className="prose-pocket">
                  <p>
                    Chat uses the existing PocketPal chat workspace with local
                    models. Answers stream token by token and render Markdown
                    and code blocks. You can copy an answer, stop generation
                    while it is running and regenerate a reply.
                  </p>
                  <h3>Conversations</h3>
                  <ul>
                    <li>
                      Each chat is a separate session. Open the sessions list to
                      search, rename, export or delete conversations.
                    </li>
                    <li>
                      Context stays with the conversation until you clear it,
                      start a new chat or change the loaded model.
                    </li>
                    <li>
                      For long answers, keep the chat open until generation
                      finishes; the response is saved when it completes.
                    </li>
                  </ul>
                  <h3>Seven tuned modes</h3>
                  <div className="table-wrap">
                    <table className="pocket-table">
                      <thead>
                        <tr>
                          <th>Mode</th>
                          <th>Best for</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>General</td>
                          <td>Everyday questions and drafting</td>
                        </tr>
                        <tr>
                          <td>Coding</td>
                          <td>Code explanation, generation and debugging</td>
                        </tr>
                        <tr>
                          <td>Research</td>
                          <td>Structured, careful analysis (pair with Research Studio)</td>
                        </tr>
                        <tr>
                          <td>Writing</td>
                          <td>Editing, rewriting and long-form text</td>
                        </tr>
                        <tr>
                          <td>Analysis</td>
                          <td>Breaking a problem into steps</td>
                        </tr>
                        <tr>
                          <td>Creative</td>
                          <td>Ideas, stories and alternative angles</td>
                        </tr>
                        <tr>
                          <td>Assistant</td>
                          <td>Short, direct task help</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p>
                    A mode applies local instructions to a dedicated Pal. Your
                    own custom instructions can be edited in Settings. The
                    temperature and context settings for a chat are controlled
                    by the loaded model’s settings in the chat interface.
                  </p>
                </div>
              </article>

              <article className="doc-section" id="agents">
                <h2>
                  <span className="num">04</span>Agents &amp; tools
                </h2>
                <div className="prose-pocket">
                  <p>
                    Agent Studio lets you build reusable assistants with their
                    own role, instructions, model, parameters, tools and memory
                    notes. An agent run is a real tool loop — not a role-play
                    that pretends to have done something.
                  </p>
                  <h3>Create an agent</h3>
                  <ol>
                    <li>
                      Open <strong>More → Agents</strong> and create a new
                      agent.
                    </li>
                    <li>
                      Give it a name, role and instructions. Choose the model
                      and optionally tune temperature, top-p, token and step
                      limits.
                    </li>
                    <li>
                      Select built-in tools or MCP tools. Save the agent and run
                      it from the Agent Studio.
                    </li>
                  </ol>
                  <h3>Built-in tools</h3>
                  <ul>
                    <li>
                      <code>list_documents</code> and{' '}
                      <code>search_documents</code> — inspect the local
                      Document Center.
                    </li>
                    <li>
                      <code>read_document</code> — read a local document’s text.
                    </li>
                    <li>
                      <code>current_datetime</code> — get the device time.
                    </li>
                  </ul>
                  <p>
                    Coding agents can also list, read, search and write project
                    files. Any write, delete or checkpoint restore opens an
                    approval sheet first. Tool errors are returned to the model
                    as tool results, so the run can recover or report failure.
                  </p>
                  <h3>MCP servers</h3>
                  <p>
                    Add optional MCP servers under <strong>More → MCP</strong>.
                    POCKET AI supports Streamable HTTP (JSON and SSE responses)
                    with <code>initialize</code>, <code>tools/list</code> and{' '}
                    <code>tools/call</code>. Bearer tokens are stored in the
                    Android Keychain and are refused for plain <code>http://</code>{' '}
                    endpoints (plain HTTP is allowed only for localhost/private
                    LAN targets without a token). POCKET AI does not host an MCP
                    server and does not run stdio servers.
                  </p>
                  <h3>History and boundaries</h3>
                  <ul>
                    <li>
                      Runs, step summaries, results and the last run summary are
                      saved locally and survive restarts.
                    </li>
                    <li>
                      There is no shell, no code execution and no web access.
                      Runtime checks validate JavaScript syntax and JSON only.
                    </li>
                  </ul>
                </div>
              </article>

              <article className="doc-section" id="research">
                <h2>
                  <span className="num">05</span>Research Studio
                </h2>
                <div className="prose-pocket">
                  <p>
                    Research Studio answers questions from the documents stored
                    in your local Document Center. Every grounded answer shows
                    the real document fragments it used, with document name and
                    fragment index.
                  </p>
                  <h3>Fast mode</h3>
                  <p>
                    Fast mode retrieves the best-matching local fragments and
                    asks the loaded model for one answer. It is the quickest way
                    to query a note, a report or an imported text file.
                  </p>
                  <h3>Deep mode</h3>
                  <ol>
                    <li>The model drafts a short research plan with up to three sub-questions.</li>
                    <li>
                      Each sub-question retrieves its own source fragments from
                      local documents.
                    </li>
                    <li>
                      The model writes one synthesis with deduplicated sources
                      attached.
                    </li>
                    <li>
                      Everything is stored as a research note with steps, plan,
                      sub-questions and sources.
                    </li>
                  </ol>
                  <p>
                    If a sub-question fails it is marked as failed and skipped;
                    if all fail, the research stops with an error. Notes can be
                    exported to Markdown or sent to chat.
                  </p>
                  <div className="callout callout-warn">
                    <AlertTriangle size={15} />
                    <span>
                      <strong>Local documents only.</strong> POCKET AI has no
                      web search. If no local source covers the question, the
                      result is explicitly labelled as relying on model
                      knowledge instead of pretending to have a citation.
                    </span>
                  </div>
                </div>
              </article>

              <article className="doc-section" id="voice">
                <h2>
                  <span className="num">06</span>Voice Studio
                </h2>
                <div className="prose-pocket">
                  <p>
                    Voice Studio captures speech, transcribes it locally with
                    Whisper and can read replies aloud with Android’s text-to-speech
                    engine.
                  </p>
                  <h3>Record and transcribe</h3>
                  <ol>
                    <li>Open <strong>More → Voice Studio</strong>.</li>
                    <li>
                      Tap record and grant microphone permission when Android
                      asks. Permission is requested only when you use the
                      feature.
                    </li>
                    <li>
                      Stop the recording. POCKET AI sends the audio to the local
                      Whisper engine on your device and stores the transcript in
                      your local history.
                    </li>
                  </ol>
                  <h3>Import WAV and listen with TTS</h3>
                  <ul>
                    <li>
                      WAV recordings (PCM or float) can be imported from the
                      Document Center and transcribed locally.
                    </li>
                    <li>
                      Use the play button to read a reply or transcript with the
                      system TTS voice; playback can be paused or stopped.
                    </li>
                    <li>
                      Transcripts are stored locally and can be used as sources
                      in research and agents.
                    </li>
                  </ul>
                  <div className="callout callout-warn">
                    <AlertTriangle size={15} />
                    <span>
                      <strong>Voice limits:</strong> MP3 and M4A are not decoded
                      locally. Recorded audio cannot be replayed inside Voice
                      Studio yet. System TTS voices labelled “network” may send
                      the spoken text to Google or another provider.
                    </span>
                  </div>
                </div>
              </article>

              <article className="doc-section" id="documents">
                <h2>
                  <span className="num">07</span>Document Center
                </h2>
                <div className="prose-pocket">
                  <p>
                    Document Center is your private local library. Imported
                    files are copied into the app’s Documents folder, split into
                    chunks and indexed for local keyword search.
                  </p>
                  <h3>Supported imports</h3>
                  <ul>
                    <li>
                      Plain text, Markdown, JSON, CSV and source code files.
                    </li>
                    <li>
                      PDF files with extractable text — handled best-effort with
                      a local FlateDecode text extractor.
                    </li>
                    <li>
                      WAV audio files for local Whisper transcription.
                    </li>
                  </ul>
                  <p>
                    Imports are capped at 25 MB per file and 1.5 million
                    characters of extracted text. POCKET AI does not perform OCR
                    on scanned PDFs or images; a scanned PDF must contain a text
                    layer, or you can use a vision-capable chat model for an
                    image.
                  </p>
                  <h3>Ask, share, delete</h3>
                  <ul>
                    <li>
                      Open a document to preview it and ask a question about its
                      content, with source excerpts.
                    </li>
                    <li>
                      Use <strong>Share / export</strong> to send the file
                      through Android’s share sheet.
                    </li>
                    <li>
                      Delete removes the metadata, the chunks and the stored
                      copy of the file.
                    </li>
                  </ul>
                </div>
              </article>

              <article className="doc-section" id="git-coding">
                <h2>
                  <span className="num">08</span>Git &amp; Coding Workspace
                </h2>
                <div className="prose-pocket">
                  <p>
                    Projects live in the Coding Workspace. Each project has a
                    file tree, editor, syntax highlighting, read-only preview,
                    checkpoints, a coding agent and a fully local Git tab powered
                    by <code>isomorphic-git</code>.
                  </p>
                  <h3>Local Git flow</h3>
                  <ol>
                    <li>Create a project, then open its Git tab.</li>
                    <li>
                      Tap <strong>Initialise</strong>. The repository gets a{' '}
                      <code>main</code> branch and your existing project files
                      appear as unstaged changes.
                    </li>
                    <li>
                      Review a unified diff, stage individual files or stage all,
                      then commit with a message.
                    </li>
                    <li>
                      Create a branch and switch between branches. Switching is
                      refused while uncommitted changes exist, so you cannot
                      silently lose work.
                    </li>
                  </ol>
                  <p>
                    Supported operations are init, status, diff, stage,
                    unstage, stage all, commit, log, list branches, create
                    branch and switch branch. There is no clone, fetch, pull,
                    push, remote management, merge or rebase. Commits use the
                    local author <code>POCKET AI &lt;pocket-ai@local&gt;</code>.
                  </p>
                  <h3>Agent, checkpoints and checks</h3>
                  <ul>
                    <li>
                      Project files are protected from path traversal; the{' '}
                      <code>.git</code> directory is hidden from the project
                      browser and blocked from editing.
                    </li>
                    <li>
                      Before editing, the coding agent creates a checkpoint. You
                      can restore a checkpoint or use the approval sheet to
                      confirm writes and deletes.
                    </li>
                    <li>
                      Static checks validate JavaScript syntax (compile-only)
                      and JSON parsing. They do not execute code.
                    </li>
                  </ul>
                </div>
              </article>

              <article className="doc-section" id="workflows">
                <h2>
                  <span className="num">09</span>Workflow Automation
                </h2>
                <div className="prose-pocket">
                  <p>
                    Workflows chain local steps into a repeatable pipeline. Six
                    ready-made workflows are included, and you can build your
                    own from a list-based step editor.
                  </p>
                  <h3>Step types</h3>
                  <div className="table-wrap">
                    <table className="pocket-table">
                      <thead>
                        <tr>
                          <th>Step</th>
                          <th>What it does</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Input</td>
                          <td>Starts the workflow with text you type</td>
                        </tr>
                        <tr>
                          <td>Document</td>
                          <td>Uses a document from the local Document Center</td>
                        </tr>
                        <tr>
                          <td>Transcribe</td>
                          <td>Runs local Whisper on a selected WAV recording</td>
                        </tr>
                        <tr>
                          <td>Project</td>
                          <td>Reads a source file from a local project</td>
                        </tr>
                        <tr>
                          <td>Prompt</td>
                          <td>Runs a local model prompt with template variables</td>
                        </tr>
                        <tr>
                          <td>Agent</td>
                          <td>Runs a saved Agent Studio agent</td>
                        </tr>
                        <tr>
                          <td>Research</td>
                          <td>Runs local document-grounded research</td>
                        </tr>
                        <tr>
                          <td>Condition</td>
                          <td>Decides whether the next steps run</td>
                        </tr>
                        <tr>
                          <td>Save</td>
                          <td>Writes the output to Document Center</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <h3>Templates and conditions</h3>
                  <p>
                    Prompt and save steps understand <code>{'{{input}}'}</code>,{' '}
                    <code>{'{{previous}}'}</code> and{' '}
                    <code>{'{{document}}'}</code>. Condition steps support six
                    operators: contains, does not contain, equals, does not
                    equal, is empty and is not empty. The default{' '}
                    <strong>Stop workflow when false</strong> skips the remaining
                    steps; turn it off to continue with the previous output
                    intact.
                  </p>
                  <p>
                    Workflows run sequentially. Long runs need the app to stay
                    active; results are only reported as saved to Document
                    Center when a save step actually succeeds.
                  </p>
                </div>
              </article>

              <article className="doc-section" id="privacy-pin">
                <h2>
                  <span className="num">10</span>Privacy, PIN &amp; data
                </h2>
                <div className="prose-pocket">
                  <p>
                    POCKET AI stores its data in the app’s private Documents
                    folder on your device: POCKET preferences, documents and
                    chunks, projects, checkpoints, agent definitions, workflows,
                    transcripts, research notes, benchmarks and a network log.
                    Chats and downloaded models are managed by the PocketPal
                    layer.
                  </p>
                  <h3>Android Keychain</h3>
                  <ul>
                    <li>
                      MCP bearer tokens are stored in the Android Keychain, not
                      in the JSON store, and are stripped from exports.
                    </li>
                    <li>
                      The app-lock PIN is never stored. POCKET AI stores a
                      salted PBKDF2-SHA256 hash with 60,000 iterations in the
                      Keychain.
                    </li>
                  </ul>
                  <h3>PIN lock</h3>
                  <ol>
                    <li>
                      Open <strong>More → Privacy Center</strong> and enable{' '}
                      <strong>App lock (PIN)</strong>.
                    </li>
                    <li>
                      Choose a 4–8 digit PIN. You can require it on launch and
                      when returning from the background.
                    </li>
                    <li>
                      After repeated wrong attempts the input is disabled for a
                      cool-down (starting at 30 seconds, growing up to 5
                      minutes). The cool-down survives restarts.
                    </li>
                  </ol>
                  <div className="callout callout-warn">
                    <AlertTriangle size={15} />
                    <span>
                      <strong>The PIN is not encryption.</strong> It gates access
                      to the app. POCKET AI does not encrypt the whole database
                      and does not offer biometric unlock in 1.0.0. If you forget
                      your PIN, the only way back in is clearing app data.
                    </span>
                  </div>
                  <h3>Backup, export and wipe</h3>
                  <ul>
                    <li>
                      Android cloud backup and device-to-device transfer are
                      disabled. Your POCKET data does not go to Google Drive via
                      app backup.
                    </li>
                    <li>
                      <strong>Export</strong> writes a JSON snapshot of POCKET
                      preferences, projects, agents, workflows, documents,
                      transcripts, research notes, benchmarks, network log and
                      MCP server settings (without tokens) and opens the Android
                      share sheet. Models and chats are not in this export.
                    </li>
                    <li>
                      <strong>Wipe POCKET data</strong> removes documents,
                      projects, checkpoints, transcripts, research notes,
                      benchmarks, custom agents and workflows, MCP servers and
                      tokens, linked agent Pals and local export files. Models
                      and chat history remain and are cleared with their own
                      controls.
                    </li>
                  </ul>
                  <h3>Network access</h3>
                  <p>
                    At startup the app fetches a small device-compatibility
                    rules file from <code>cdn.jsdelivr.net</code>. Other traffic
                    happens only through features you use: Hugging Face search
                    and downloads, MCP servers you add, feedback sharing and
                    system TTS voices labelled network. There is no ad or
                    analytics SDK in the POCKET layer. Read the full{' '}
                    <a href="/privacy">privacy policy</a> for details.
                  </p>
                </div>
              </article>

              <article className="doc-section" id="troubleshooting">
                <h2>
                  <span className="num">11</span>Troubleshooting &amp; limits
                </h2>
                <div className="prose-pocket">
                  <h3>A model fails to load or the app closes</h3>
                  <p>
                    The model is probably too large for the memory Android gave
                    the app. Close other apps, try a smaller quantisation such
                    as Q4_K_M, or choose a model with fewer parameters. The
                    hardware-fit badge in Model Center is an estimate and not a
                    guarantee.
                  </p>
                  <h3>Answers are slow, repetitive or echo the prompt</h3>
                  <p>
                    Small models (135M–360M parameters) are useful for testing
                    that inference works, but they are weak at summarising and
                    reasoning. Use a larger instruction-tuned GGUF model for
                    real work and expect CPU speed to depend heavily on your
                    phone.
                  </p>
                  <h3>Research says it has no sources</h3>
                  <p>
                    Import the document first in Document Center and check that
                    it contains extractable text. Scanned PDFs without a text
                    layer return no text because POCKET AI has no OCR. The
                    research result will be labelled as model knowledge instead
                    of inventing citations.
                  </p>
                  <h3>Share sheet does not open</h3>
                  <p>
                    The Document Center share button and the privacy export need
                    at least one app on your phone that can receive files. If
                    Android has no share target, install a file manager or
                    email/cloud app, or use the export file in the app’s
                    Documents folder directly.
                  </p>
                  <h3>I forgot my PIN</h3>
                  <p>
                    There is no recovery code. The PIN protects local data and
                    is not stored anywhere. Clear POCKET AI’s app data in
                    Android Settings and set up the app again.
                  </p>
                  <h3>Known limits in 1.0.0</h3>
                  <ul>
                    <li>Android only; no iOS build.</li>
                    <li>Research uses local documents only; no web search.</li>
                    <li>Git Studio is local; no clone/fetch/pull/push/merge/rebase.</li>
                    <li>PDF extraction is best-effort; no OCR for scanned PDFs.</li>
                    <li>CPU inference only; no Hexagon NPU backend.</li>
                    <li>Model downloads can be cancelled, not paused and resumed.</li>
                    <li>No shell, no code execution, no MCP server hosting.</li>
                    <li>PIN lock is not full database encryption.</li>
                  </ul>
                  <div className="callout">
                    <ShieldCheck size={15} />
                    <span>
                      <strong>Found a bug?</strong> Open an issue at{' '}
                      <a
                        href={RELEASE.newIssueUrl}
                        target="_blank"
                        rel="noopener noreferrer">
                        github.com/dewijs1509/pocket-ai/issues
                        <ArrowUpRight size={11} />
                      </a>{' '}
                      with your phone model, Android version and app version.{' '}
                      <Check size={12} className="inline" /> Please leave out
                      PINs, tokens and private documents.
                    </span>
                  </div>
                </div>
              </article>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-[var(--line)] pt-6">
                <a
                  className="text-link"
                  href="https://github.com/dewijs1509/pocket-ai/blob/main/docs/POCKET_AI.md"
                  target="_blank"
                  rel="noopener noreferrer">
                  Technical documentation
                  <ArrowUpRight size={13} />
                </a>
                <a
                  className="text-link"
                  href="https://github.com/dewijs1509/pocket-ai/blob/main/docs/PRIVACY.md"
                  target="_blank"
                  rel="noopener noreferrer">
                  Privacy policy source
                  <ArrowUpRight size={13} />
                </a>
                <a className="text-link" href={RELEASE.releasesUrl} target="_blank" rel="noopener noreferrer">
                  All releases
                  <ArrowUpRight size={13} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
