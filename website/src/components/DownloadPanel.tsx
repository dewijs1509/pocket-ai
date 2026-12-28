import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Download,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';

import {RELEASE, RELEASE_HIGHLIGHTS} from '../data/release';
import {CopyButton} from './CopyButton';
import {LogoMark} from './Logo';

export function DownloadPanel({
  verifyHref = '/download#verify',
  compact = false,
}: {
  verifyHref?: string;
  compact?: boolean;
}) {
  return (
    <div className="release-wrap">
      <div className="release-card">
        <div className="release-grid">
          <div>
            <div className="release-app-row">
              <LogoMark size={58} className="release-app-icon" />
              <div>
                <p className="release-title">POCKET AI</p>
                <p className="release-subtitle">
                  Android release · v{RELEASE.version} · build {RELEASE.build}
                </p>
              </div>
            </div>

            <h2 className="release-headline">
              {compact ? (
                <>
                  Ready when you are.{' '}
                  <span className="serif text-gradient">Your pocket is open.</span>
                </>
              ) : (
                <>
                  Download POCKET AI{' '}
                  <span className="serif text-gradient">for Android.</span>
                </>
              )}
            </h2>
            <p className="release-desc">
              One release-signed APK. No account, no subscription and no Play
              Store dependency. Install POCKET AI directly on your Android phone
              and bring your own GGUF models.
            </p>

            <div className="release-actions">
              <a
                className="btn btn-light btn-lg"
                href={RELEASE.downloadUrl}
                rel="noopener noreferrer">
                <Download size={17} />
                Download APK · {RELEASE.apkSize}
              </a>
              <a className="btn btn-outline btn-lg" href={verifyHref}>
                <ShieldCheck size={16} />
                Verify &amp; install
              </a>
            </div>

            <ul className="release-highlights">
              {RELEASE_HIGHLIGHTS.map(item => (
                <li key={item}>
                  <Check size={14} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
              <a
                className="text-link"
                href={RELEASE.releasesUrl}
                target="_blank"
                rel="noopener noreferrer">
                All release assets &amp; source
                <ArrowUpRight size={13} />
              </a>
              <a
                className="text-link"
                href="/download#install"
              >
                How to install
                <ArrowUpRight size={13} />
              </a>
            </div>
          </div>

          <div className="release-specs">
            <div className="spec-card">
              <div className="spec-card-label">
                <Smartphone size={13} />
                Release details
              </div>
              <div className="spec-grid-2">
                <div className="spec-cell">
                  <span>Version</span>
                  <strong>
                    {RELEASE.version} <span className="font-normal text-[var(--muted)]">· build {RELEASE.build}</span>
                  </strong>
                </div>
                <div className="spec-cell">
                  <span>Compatibility</span>
                  <strong>{RELEASE.minAndroid}</strong>
                </div>
                <div className="spec-cell">
                  <span>Architecture</span>
                  <strong>{RELEASE.abi}</strong>
                </div>
                <div className="spec-cell">
                  <span>APK size</span>
                  <strong>{RELEASE.apkSize}</strong>
                </div>
                <div className="spec-cell">
                  <span>Signature</span>
                  <strong>Release-signed</strong>
                </div>
                <div className="spec-cell">
                  <span>Base</span>
                  <strong>{RELEASE.base}</strong>
                </div>
              </div>
            </div>

            <div className="spec-card">
              <div className="sha-box-label !mt-0">
                <div className="spec-card-label">
                  <ShieldCheck size={13} />
                  SHA-256 checksum
                </div>
                <CopyButton value={RELEASE.sha256} />
              </div>
              <div className="sha-box" aria-label="SHA-256 checksum of the arm64 APK">
                {RELEASE.sha256}
              </div>
              <p className="!mt-3 !text-[11.5px] !leading-relaxed !text-[var(--muted)]">
                Compare this hash with the downloaded file before you install.
                Every byte of the published arm64 APK should match.
              </p>
            </div>

            <div className="release-note">
              <AlertTriangle size={14} />
              <span>
                Android may show a warning when you install an app from outside
                Google Play. POCKET AI is not on Google Play; only install the
                APK from this page or the official GitHub release.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
