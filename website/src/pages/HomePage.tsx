import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Cpu,
  Download,
  KeyRound,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Workflow,
} from 'lucide-react';

import {BentoGrid} from '../components/BentoGrid';
import {CtaBand} from '../components/CtaBand';
import {DownloadPanel} from '../components/DownloadPanel';
import {PhoneFrame} from '../components/PhoneFrame';
import {Reveal} from '../components/Reveal';
import {Showcase} from '../components/Showcase';
import {RELEASE} from '../data/release';

const SPECS = [
  {
    icon: Cpu,
    title: 'Local GGUF models',
    label: 'llama.rn · CPU inference',
  },
  {
    icon: ShieldCheck,
    title: 'Private by architecture',
    label: 'No account · No ads · No analytics',
  },
  {
    icon: Smartphone,
    title: 'Android-first',
    label: 'Android 7.0+ · arm64-v8a',
  },
  {
    icon: KeyRound,
    title: 'Signed release',
    label: `v${RELEASE.version} · SHA-256 published`,
  },
];

const PILLARS = [
  {
    icon: Cpu,
    title: 'Local AI where it counts',
    copy: 'Chat, agents, research, workflows, transcription and text-to-speech run on your device with local GGUF models and Whisper.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Your models. Your settings.',
    copy: 'Import your own GGUF file or pick one on Hugging Face. Tune temperature, context, chat modes and per-agent limits.',
  },
  {
    icon: BadgeCheck,
    title: 'No mandatory subscription',
    copy: 'The core app is free and open source under MIT. No account gate, no ads and no paywall around your local tools.',
  },
  {
    icon: Layers,
    title: 'One integrated workspace',
    copy: 'Chat, documents, research, agents, voice, Git and workflows share one local data layer instead of six disconnected apps.',
  },
  {
    icon: Smartphone,
    title: 'Android-first, not shrunken desktop',
    copy: 'Built around the phone in your pocket, including file pickers, share sheets, the Android Keychain and background-safe saving.',
  },
];

const PRINCIPLES = [
  {
    num: '01',
    title: 'No silent cloud.',
    copy: 'Prompts, documents and research stay on the device. Local isn’t a mode you have to remember to switch on — it is the default for the POCKET workspace.',
    tag: 'Local-first by default',
  },
  {
    num: '02',
    title: 'Clear boundaries, not checklists.',
    copy: 'Research reads local documents, not the web. Git Studio has no push. Voice decodes WAV, not MP3. If a capability has an edge, the app and the website say so.',
    tag: 'No pretend features',
  },
  {
    num: '03',
    title: 'Private by architecture.',
    copy: 'No account, no ads and no analytics in the POCKET layer. Android cloud backup is off. The PIN becomes a salted PBKDF2-SHA256 hash stored in the Keychain, with a cool-down after wrong attempts.',
    tag: 'PIN lock · 60,000 PBKDF2 rounds',
  },
  {
    num: '04',
    title: 'Open about the network.',
    copy: 'Two real network paths exist: a small device-rules fetch from jsDelivr at startup, and features you choose to use, such as Hugging Face, MCP servers, feedback sharing and system TTS voices.',
    tag: 'Read the privacy policy',
  },
];

export function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="grid-overlay" aria-hidden="true" />
        <div
          className="orb orb-violet"
          style={{width: 640, height: 640, left: '-20%', top: '-24%'}}
          aria-hidden="true"
        />
        <div
          className="orb orb-sky"
          style={{width: 520, height: 520, right: '-14%', top: '8%'}}
          aria-hidden="true"
        />

        <div className="shell">
          <div className="hero-grid">
            <div>
              <div className="hero-eyebrow">
                <span className="status-dot" />
                v{RELEASE.version} · Android release live
              </div>
              <h1 className="hero-title">
                <span>Your AI.</span>
                <span>Your device.</span>
                <span className="line-3">
                  <span className="serif">Your control.</span>
                </span>
              </h1>
              <p className="hero-sub">
                Meet POCKET AI. A powerful AI workspace designed to bring
                intelligent tools, local models and creative workflows directly
                to your Android device.
              </p>
              <div className="hero-actions">
                <a
                  className="btn btn-light btn-lg"
                  href={RELEASE.downloadUrl}
                  rel="noopener noreferrer">
                  <Download size={17} />
                  Download for Android
                </a>
                <a className="btn btn-outline btn-lg" href="/features">
                  Explore features
                  <ArrowRight size={15} />
                </a>
              </div>
              <div className="hero-meta">
                <span>
                  <Smartphone size={13} />
                  Android 7.0+
                </span>
                <span>
                  <Cpu size={13} />
                  v{RELEASE.version} · {RELEASE.apkSize}
                </span>
                <span>
                  <KeyRound size={13} />
                  Signed APK · SHA-256
                </span>
              </div>
            </div>

            <div className="hero-stage">
              <div className="hero-orbit" aria-hidden="true" />
              <div className="hero-phone hero-phone-back">
                <PhoneFrame
                  src="/screenshots/research.webp"
                  alt="POCKET AI Research Studio showing a deep-mode report with a source-grounded answer"
                />
              </div>
              <div className="hero-phone hero-phone-front">
                <PhoneFrame
                  src="/screenshots/models.webp"
                  alt="POCKET AI Model Center showing an imported local GGUF model ready to load"
                  priority
                />
              </div>

              <div className="hero-chip hero-chip-a">
                <span className="hero-chip-icon">
                  <Cpu size={14} />
                </span>
                <span>
                  Local GGUF models
                  <small>Imported on-device</small>
                </span>
              </div>
              <div className="hero-chip hero-chip-b">
                <span className="hero-chip-icon">
                  <ShieldCheck size={14} />
                </span>
                <span>
                  PIN lock · Keychain
                  <small>No cloud backup</small>
                </span>
              </div>
              <div className="hero-chip hero-chip-c">
                <span className="hero-chip-icon">
                  <Workflow size={14} />
                </span>
                <span>
                  Workflow conditions
                  <small>True → 4 / 4 steps</small>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="spec-rail">
        <div className="shell">
          <div className="spec-grid">
            {SPECS.map(item => {
              const Icon = item.icon;
              return (
                <div className="spec-item" key={item.title}>
                  <span className="spec-item-icon">
                    <Icon size={17} strokeWidth={1.7} />
                  </span>
                  <div>
                    <strong>{item.title}</strong>
                    <span>{item.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <section className="section manifesto">
        <div className="shell">
          <div className="manifesto-grid">
            <Reveal>
              <span className="kicker">Why POCKET AI</span>
              <h2 className="manifesto-title">
                A workspace that works for you.{' '}
                <em>Not for an algorithm.</em>
              </h2>
            </Reveal>
            <Reveal delay={0.08}>
              <div className="manifesto-copy">
                <p>
                  Most AI tools ask you to rent intelligence by the query. POCKET
                  AI takes a different route: it turns the Android phone you
                  already own into a self-contained AI workspace, with your
                  models, your documents and your data under your thumb.
                </p>
                <p>
                  No account wall. No credit counter. No magic — just real local
                  inference, real files and real boundaries you can read in
                  plain language.
                </p>
                <div className="pillar-list">
                  {PILLARS.map(pillar => {
                    const Icon = pillar.icon;
                    return (
                      <div className="pillar" key={pillar.title}>
                        <Icon size={17} strokeWidth={1.7} />
                        <div>
                          <strong>{pillar.title}</strong>
                          <span>{pillar.copy}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="shell">
          <Reveal>
            <div className="section-head">
              <div>
                <span className="kicker">The workspace</span>
                <h2 className="section-title">
                  Nine tools.{' '}
                  <span className="serif text-gradient">One pocket.</span>
                </h2>
              </div>
              <p className="section-desc">
                From a first local chat to agents, source-grounded research,
                version control and conditional workflows — every tool shares
                the same private workspace. No sign-up between them.
              </p>
            </div>
          </Reveal>

          <BentoGrid />

          <div className="mt-9 flex justify-center">
            <a className="btn btn-outline" href="/features">
              See all nine features in detail
              <ArrowRight size={15} />
            </a>
          </div>
        </div>
      </section>

      <Showcase />

      <section className="section">
        <div className="shell">
          <div className="principles-grid">
            <Reveal>
              <div className="principles-intro">
                <span className="kicker">What we do not claim</span>
                <h2 className="manifesto-title">
                  Powerful where it’s local.{' '}
                  <em>Honest where it isn’t.</em>
                </h2>
                <p className="section-desc !mt-5">
                  A privacy label is easy. Architecture is harder. POCKET AI is
                  explicit about what runs on the device, what needs the
                  network, and what this release simply does not do.
                </p>
                <div className="mt-6">
                  <a className="text-link" href="/privacy">
                    Read the privacy policy
                    <ArrowUpRight size={13} />
                  </a>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.08}>
              <div className="principles-list">
                {PRINCIPLES.map(principle => (
                  <article className="principle" key={principle.num}>
                    <span className="principle-num">{principle.num}</span>
                    <div>
                      <h3>{principle.title}</h3>
                      <p>{principle.copy}</p>
                      {principle.num === '04' ? (
                        <a className="principle-tag" href="/privacy">
                          <ShieldCheck size={11} />
                          {principle.tag}
                        </a>
                      ) : (
                        <span className="principle-tag">{principle.tag}</span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section" id="download">
        <div className="shell">
          <Reveal>
            <div className="section-head">
              <div>
                <span className="kicker">Download</span>
                <h2 className="section-title">
                  One signed APK.{' '}
                  <span className="serif text-gradient">No strings attached.</span>
                </h2>
              </div>
              <p className="section-desc">
                Version {RELEASE.version} is built, signed with the POCKET AI
                release key and published. Check the size, verify the checksum
                and install directly on Android.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.06}>
            <DownloadPanel verifyHref="/download#verify" />
          </Reveal>
        </div>
      </section>

      <CtaBand
        kicker="Ready when you are"
        title={
          <>
            Your phone is already powerful.{' '}
            <span className="serif text-gradient">Give it a real brain.</span>
          </>
        }
        copy="Download POCKET AI 1.0.0 for Android and run your first local model in minutes. No account, no subscription, no Play Store required."
        secondaryLabel="Read the documentation"
        secondaryHref="/documentation"
      />
    </>
  );
}
