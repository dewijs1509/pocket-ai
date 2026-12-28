import {
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Eye,
  GitBranch,
  ShieldCheck,
} from 'lucide-react';

import {CtaBand} from '../components/CtaBand';
import {LogoMark} from '../components/Logo';
import {PageHero} from '../components/PageHero';
import {Reveal} from '../components/Reveal';
import {RELEASE} from '../data/release';

const VALUES = [
  {
    icon: ShieldCheck,
    title: 'Local by default',
    copy: 'The default path for prompts, documents and research is the device in your hand. Local is the architecture, not an upsell.',
  },
  {
    icon: Eye,
    title: 'Honest boundaries',
    copy: 'Every feature page and every screen says what a tool does not do. Limits are documented, not buried.',
  },
  {
    icon: CheckCircle2,
    title: 'Real features only',
    copy: 'No placeholder buttons. If something needs the network, a missing provider or a platform we do not ship, the app says so.',
  },
  {
    icon: Code2,
    title: 'Open source',
    copy: 'MIT-licensed, built in the open on GitHub. Read the code, verify the release, open an issue or send a fix.',
  },
];

export function AboutPage() {
  return (
    <>
      <PageHero
        kicker="About POCKET AI"
        title={
          <>
            Built for the phone.{' '}
            <span className="serif">Not the server.</span>
          </>
        }
        lead="POCKET AI is an independent, open-source AI workspace for Android. It asks a simple question: how much real AI work can you do on a device you already own, without renting it by the month?"
        meta={
          <>
            <span className="pill pill-violet">Independent project</span>
            <span className="pill">MIT License</span>
            <span className="pill">Based on PocketPal AI 1.25.1</span>
            <span className="pill">Android-first</span>
          </>
        }
      />

      <section className="section">
        <div className="shell">
          <div className="about-grid">
            <Reveal>
              <div className="about-visual">
                <div>
                  <LogoMark size={92} className="about-visual-mark" />
                </div>
                <div>
                  <span className="kicker kicker-muted">POCKET AI · v{RELEASE.version}</span>
                  <p className="about-visual-title mt-3">
                    Your AI.
                    <br />
                    Your device.
                    <br />
                    Your control.
                  </p>
                  <div className="about-visual-meta mt-6">
                    <span className="pill pill-mint">Signed release</span>
                    <span className="pill">124.7 MB APK</span>
                    <span className="pill">Android 7.0+</span>
                    <span className="pill">arm64-v8a</span>
                  </div>
                </div>
              </div>
            </Reveal>

            <div className="about-story">
              <Reveal>
                <h2>Why POCKET AI exists.</h2>
                <p>
                  AI on a phone usually means a thin client talking to someone
                  else’s data centre. That is convenient, but it quietly turns
                  your most personal device into a terminal for a rental
                  service: an account here, a subscription there, your notes
                  and questions living on servers you will never see.
                </p>
                <p>
                  POCKET AI takes the opposite bet. Modern phones have more
                  memory and compute than the laptops that trained the first
                  large models. With a well-chosen GGUF model and a clean local
                  workspace, a phone can be a genuinely useful AI machine — one
                  that works on a train, in a basement, or simply without
                  asking for your email address.
                </p>
              </Reveal>

              <Reveal delay={0.05}>
                <h2>Built on PocketPal AI.</h2>
                <p>
                  POCKET AI is an independent fork of{' '}
                  <a
                    href="https://github.com/a-ghorbani/pocketpal-ai"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-link">
                    PocketPal AI 1.25.1
                    <ArrowUpRight size={13} />
                  </a>{' '}
                  (MIT, commit <code>596dd90</code>). PocketPal provides the
                  proven local inference stack with <code>llama.rn</code>, the
                  chat foundation, model downloads, Whisper speech and theming.
                  POCKET AI adds its own layer on top: a dedicated navigation
                  and design system, Home, seven chat modes, Model Center with
                  local GGUF import, Agent Studio, Research Studio, Voice
                  Studio, Document Center, Coding Workspace with local Git,
                  Workflow Automation, Performance Center, MCP integration and a
                  hardened Privacy Center.
                </p>
                <p>
                  PocketPal AI remains the work of its authors and contributors
                  (© 2024 Asghar Ghorbani and contributors). POCKET AI is not
                  an official PocketPal release and is not affiliated with or
                  endorsed by the PocketPal project.
                </p>
              </Reveal>

              <Reveal delay={0.05}>
                <h2>What we believe.</h2>
                <div className="value-grid">
                  {VALUES.map(value => {
                    const Icon = value.icon;
                    return (
                      <div className="value-card" key={value.title}>
                        <Icon size={19} strokeWidth={1.7} />
                        <h3>{value.title}</h3>
                        <p>{value.copy}</p>
                      </div>
                    );
                  })}
                </div>
              </Reveal>

              <Reveal delay={0.05}>
                <h2>What 1.0.0 is — and is not.</h2>
                <p>
                  Version 1.0.0 is the first public release: a signed arm64-v8a
                  APK and an x86_64 emulator APK, published through GitHub
                  Releases with open checksums. It is a complete release of the
                  workspace, not a teaser.
                </p>
                <p>
                  It is also honest about its edges. The Android release uses
                  CPU inference; there is no Hexagon NPU backend, web research,
                  OCR, remote Git, shell or iOS build. It was tested with an
                  automated suite and on an Android 15 x86_64 emulator; it has
                  not been tested on every physical phone or every Android
                  version from 7.0 to 16. Early users who try it on real
                  hardware are part of making the next version better.
                </p>
              </Reveal>

              <Reveal delay={0.05}>
                <h2>Technology, briefly.</h2>
                <div className="table-wrap">
                  <table className="pocket-table">
                    <thead>
                      <tr>
                        <th>Layer</th>
                        <th>What POCKET AI uses</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>App</td>
                        <td>React Native 0.87, Hermes, TypeScript, MobX, React Navigation</td>
                      </tr>
                      <tr>
                        <td>Local AI</td>
                        <td>llama.rn for GGUF chat, whisper.rn for on-device speech recognition</td>
                      </tr>
                      <tr>
                        <td>Local Git</td>
                        <td>isomorphic-git (pure JavaScript, no network transport)</td>
                      </tr>
                      <tr>
                        <td>Security</td>
                        <td>Android Keychain, PBKDF2-SHA256 via @noble/hashes (60,000 iterations)</td>
                      </tr>
                      <tr>
                        <td>Website</td>
                        <td>Vite, React 19, TypeScript, Tailwind CSS v4, Framer Motion, self-hosted fonts</td>
                      </tr>
                      <tr>
                        <td>License</td>
                        <td>MIT — free to use, study, share and improve</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Reveal>

              <Reveal delay={0.05}>
                <h2>Get involved.</h2>
                <p>
                  POCKET AI is maintained as an open-source project. Read the
                  source on{' '}
                  <a
                    className="text-link"
                    href={RELEASE.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer">
                    GitHub
                    <ArrowUpRight size={13} />
                  </a>
                  , report bugs or ideas in the{' '}
                  <a
                    className="text-link"
                    href={RELEASE.newIssueUrl}
                    target="_blank"
                    rel="noopener noreferrer">
                    issue tracker
                    <ArrowUpRight size={13} />
                  </a>
                  , and verify every release against its published SHA-256.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="pill">
                    <GitBranch size={11} /> main branch
                  </span>
                  <span className="pill pill-violet">v{RELEASE.version}</span>
                  <span className="pill pill-mint">MIT</span>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <CtaBand
        kicker="Join the first release"
        title={
          <>
            A serious workspace.{' '}
            <span className="serif text-gradient">A first public version.</span>
          </>
        }
        copy="Download POCKET AI 1.0.0 for Android, verify the signed APK and see how far local AI goes on your own phone."
        secondaryLabel="Read the changelog"
        secondaryHref="/changelog"
      />
    </>
  );
}
