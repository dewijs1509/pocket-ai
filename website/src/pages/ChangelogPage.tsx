import {
  ArrowUpRight,
  Info,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';

import {CtaBand} from '../components/CtaBand';
import {PageHero} from '../components/PageHero';
import {Reveal} from '../components/Reveal';
import {KNOWN_LIMITS, RELEASE} from '../data/release';

const GROUPS = [
  {
    title: 'Added',
    icon: Plus,
    items: [
      'POCKET AI website with seven pages, real Android screenshots, responsive layout, SEO, Open Graph, favicon, sitemap, robots.txt and a direct APK download.',
      'Public APK distribution through GitHub Releases: an arm64-v8a build for Android phones and an x86_64 build for emulators, both signed with the POCKET AI release key.',
      'Document Center sharing: every imported document can be shared or exported through the Android share sheet.',
      'Persistent agent history: runs, results and the last run summary survive restarts.',
      'Security documentation with the release verification steps, checksums and permission overview.',
    ],
  },
  {
    title: 'Changed',
    icon: RefreshCw,
    items: [
      'Release signing no longer falls back to the debug keystore. Production builds use android/keystore.properties or APP_RELEASE_STORE_* environment variables and fail closed if the key is missing.',
      'Version 1.0.0 (versionCode 10000). The universal fat APK is replaced by two ABI-split APKs: arm64-v8a (124.7 MB) and x86_64 (137.5 MB).',
      'PIN hashing now uses 60,000 PBKDF2-SHA256 iterations with a random salt per PIN, up from the earlier iteration count.',
      'PocketStore writes are atomic (temp file + move). A corrupt JSON store is kept as a timestamped backup before the app starts with clean state.',
      'Privacy screen, About screen and README now describe the actual Android-only release, the real network behaviour and the jsDelivr rules fetch.',
      'Full wipe also removes agent-linked Pals and local exports.',
    ],
  },
  {
    title: 'Fixed',
    icon: Wrench,
    items: [
      'PIN brute-force: repeated wrong attempts trigger a persistent cool-down starting at 30 seconds and growing to a maximum of 5 minutes; the lock screen shows a live countdown and disables the input.',
      'PIN lock could trap a user after a restore or missing Keychain entry; the app now verifies the hash and disables the lock safely when it is absent.',
      'MCP server creation accepted bearer tokens over plain HTTP; tokens are now refused unless the endpoint uses HTTPS.',
      'Android export in the privacy screen used a path that could not be shared; exports now use a file:// URI.',
      'Agent history was not persisted; runs are now flushed on changes and when the app moves to the background.',
      'Clearing local data could leave Pals and exports behind.',
    ],
  },
  {
    title: 'Security',
    icon: ShieldCheck,
    items: [
      'Android cloud backup and device-to-device transfer are disabled in the manifest and excluded by backup rules.',
      'Release keystore and android/keystore.properties are git-ignored and never shipped in the source archive, APK or documentation.',
      'No API keys or production credentials are included in the public APK. Upstream cloud services use placeholder configuration in this build.',
      'MCP bearer tokens remain in the Android Keychain and are refused over plain HTTP endpoints.',
    ],
  },
];

export function ChangelogPage() {
  return (
    <>
      <PageHero
        kicker="Changelog"
        title={
          <>
            Version {RELEASE.version}.{' '}
            <span className="serif">The first public release.</span>
          </>
        }
        lead="Every public version of POCKET AI, with what changed, what was fixed and what deliberately stayed out of scope."
        meta={
          <>
            <span className="pill pill-mint">Latest · v{RELEASE.version}</span>
            <span className="pill">Released {RELEASE.released}</span>
            <span className="pill">Android 7.0+</span>
          </>
        }
      />

      <section className="section">
        <div className="shell">
          <Reveal>
            <div className="changelog-entry">
              <div className="changelog-meta">
                <div className="changelog-version">
                  <span>v{RELEASE.version}</span>
                  <span className="pill pill-mint">Latest</span>
                </div>
                <div className="changelog-date">{RELEASE.released}</div>
                <div className="mt-4 flex flex-col gap-2">
                  <a className="text-link" href="/download">
                    Download this version
                    <ArrowUpRight size={13} />
                  </a>
                  <a
                    className="text-link"
                    href={RELEASE.releaseNotesUrl}
                    target="_blank"
                    rel="noopener noreferrer">
                    GitHub release
                    <ArrowUpRight size={13} />
                  </a>
                </div>
              </div>

              <div className="changelog-card">
                <span className="kicker kicker-muted">
                  First public release · build {RELEASE.build}
                </span>
                <h2>POCKET AI arrives on Android.</h2>
                <p>
                  This is the first version of POCKET AI published outside the
                  development environment: a signed, ABI-split Android release
                  of the private-first AI workspace, plus its public website and
                  release documentation.
                </p>
                <p>
                  It keeps the PocketPal AI {RELEASE.base.replace('PocketPal AI ', '')} foundation
                  and adds the POCKET layer: Home, seven chat modes, Model Center
                  with local GGUF import, Agent Studio, Research Studio, Voice
                  Studio, Document Center, Coding Workspace with local Git,
                  workflow conditions, Performance Center, MCP client and the
                  Privacy Center.
                </p>

                <div className="changelog-groups">
                  {GROUPS.map(group => {
                    const Icon = group.icon;
                    return (
                      <div className="changelog-group" key={group.title}>
                        <h3>
                          <Icon size={12} />
                          {group.title}
                        </h3>
                        <ul>
                          {group.items.map(item => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>

                <div className="boundary-note !mt-8">
                  <Info size={14} />
                  <span>
                    <strong className="text-[var(--text)]">
                      Android only.
                    </strong>{' '}
                    There is no iOS build in this release. The published APK is
                    a direct GitHub Releases download, not a Google Play
                    listing. Testing was done on an Android 15 x86_64 emulator
                    and with the automated test suite; physical ARM phones and
                    Android 7–14 should be checked by early users.
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section-tight">
        <div className="shell">
          <Reveal>
            <div className="section-head">
              <div>
                <span className="kicker">Known limitations</span>
                <h2 className="section-title">
                  Honest edges of{' '}
                  <span className="serif text-gradient">version 1.0.0.</span>
                </h2>
              </div>
              <p className="section-desc">
                These boundaries ship with the release. They are listed here so
                you can decide whether POCKET AI fits your workflow before you
                download.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.05}>
            <div className="limits-grid">
              {KNOWN_LIMITS.map((limit, index) => (
                <div className="limit-card" key={limit}>
                  <h3>Limit 0{index + 1}</h3>
                  <p>{limit}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <CtaBand
        kicker="Version 1.0.0"
        title={
          <>
            The first chapter.{' '}
            <span className="serif text-gradient">Yours to install.</span>
          </>
        }
        copy="Download the signed arm64-v8a APK, check the SHA-256 and explore the workspace on your own Android phone."
        secondaryLabel="Read the documentation"
        secondaryHref="/documentation"
      />
    </>
  );
}
