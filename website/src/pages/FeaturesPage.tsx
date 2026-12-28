import {ArrowUpRight, Info} from 'lucide-react';

import {CtaBand} from '../components/CtaBand';
import {FeatureVisual} from '../components/FeatureVisual';
import {PageHero} from '../components/PageHero';
import {Reveal} from '../components/Reveal';
import {FEATURES} from '../data/features';
import {KNOWN_LIMITS, RELEASE} from '../data/release';

const LIMITS = [
  {
    title: 'No web research',
    body: KNOWN_LIMITS[0],
  },
  {
    title: 'Local Git only',
    body: KNOWN_LIMITS[1],
  },
  {
    title: 'No OCR',
    body: KNOWN_LIMITS[2],
  },
  {
    title: 'CPU inference',
    body: KNOWN_LIMITS[3],
  },
  {
    title: 'No resume on downloads',
    body: KNOWN_LIMITS[4],
  },
  {
    title: 'PIN is not encryption',
    body: KNOWN_LIMITS[5],
  },
  {
    title: 'Android only',
    body: 'There is no iOS build in this release. POCKET AI is designed, built and published for Android.',
  },
  {
    title: 'No shell or OpenCode runtime',
    body: 'The coding agent works on project files through tools and approval gates. Static checks validate JavaScript syntax and JSON only; no code is executed.',
  },
  {
    title: 'Voice Studio decodes WAV only',
    body: 'MP3 and M4A are not transcribed locally. Recorded audio cannot be replayed inside Voice Studio, and network-labelled TTS voices may use the internet.',
  },
];

export function FeaturesPage() {
  return (
    <>
      <PageHero
        kicker="Features"
        title={
          <>
            Everything you need.{' '}
            <span className="serif">Nothing you don’t.</span>
          </>
        }
        lead="Nine focused tools, one local workspace. Here is what each part of POCKET AI does, how it works on Android, and exactly where its edges are."
        meta={
          <>
            <span className="pill pill-violet">9 feature areas</span>
            <span className="pill">Version {RELEASE.version}</span>
            <span className="pill">Android 7.0+</span>
            <span className="pill">arm64-v8a APK</span>
          </>
        }
      />

      <section className="section">
        <div className="shell">
          <div className="feature-detail-list">
            {FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <Reveal key={feature.id} delay={(index % 2) * 0.04}>
                  <article className="feature-detail" id={feature.id}>
                    <div className="feature-detail-copy">
                      <div className="flex items-center gap-3">
                        <div className="feature-icon">
                          <Icon size={20} strokeWidth={1.7} />
                        </div>
                        <div>
                          <span className="feature-index">
                            {feature.number} / 09
                          </span>
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--violet-soft)]">
                            {feature.tagline}
                          </p>
                        </div>
                      </div>
                      <h2>{feature.name}</h2>
                      <p>{feature.description}</p>
                      <ul className="check-list">
                        {feature.points.map(point => (
                          <li key={point}>
                            <span className="mt-[7px] block h-[5px] w-[5px] flex-none rounded-full bg-[var(--violet-soft)]" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="boundary-note">
                        <Info size={14} />
                        <span>
                          <strong className="text-[var(--text)]">
                            Good to know:
                          </strong>{' '}
                          {feature.boundary}
                        </span>
                      </div>
                    </div>
                    <div className="feature-detail-visual">
                      <FeatureVisual id={feature.id} />
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="shell">
          <Reveal>
            <div className="section-head">
              <div>
                <span className="kicker">Limits in plain sight</span>
                <h2 className="section-title">
                  What this release{' '}
                  <span className="serif text-gradient">does not do.</span>
                </h2>
              </div>
              <p className="section-desc">
                No feature list is complete without its edges. These are the
                real constraints of POCKET AI 1.0.0 — documented instead of
                hidden behind an asterisk.
              </p>
            </div>
          </Reveal>
          <div className="limits-grid">
            {LIMITS.map(limit => (
              <div className="limit-card" key={limit.title}>
                <h3>{limit.title}</h3>
                <p>{limit.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <a className="text-link" href={RELEASE.releaseNotesUrl} target="_blank" rel="noopener noreferrer">
              Read the full release notes
              <ArrowUpRight size={13} />
            </a>
          </div>
        </div>
      </section>

      <CtaBand
        kicker="Try it on your phone"
        title={
          <>
            Every tool above.{' '}
            <span className="serif text-gradient">One 125 MB install.</span>
          </>
        }
        copy="Download POCKET AI 1.0.0 for Android, verify the SHA-256 and bring your own local model. The core workspace needs no account."
        secondaryLabel="See install & verify steps"
        secondaryHref="/download#install"
      />
    </>
  );
}
