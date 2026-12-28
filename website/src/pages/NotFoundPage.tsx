import {ArrowRight, Home} from 'lucide-react';

import {RELEASE} from '../data/release';

export function NotFoundPage() {
  return (
    <section className="not-found">
      <div className="grid-overlay" aria-hidden="true" />
      <div
        className="orb orb-violet"
        style={{width: 560, height: 560, left: '-18%', top: '-20%'}}
        aria-hidden="true"
      />
      <div
        className="orb orb-sky"
        style={{width: 420, height: 420, right: '-10%', bottom: '-10%'}}
        aria-hidden="true"
      />
      <div className="shell">
        <div className="relative z-[2] max-w-[680px]">
          <div className="not-found-code">404</div>
          <span className="kicker">Lost in the pocket</span>
          <h1 className="page-title !text-[clamp(2.2rem,5vw,4.2rem)]">
            This page drifted{' '}
            <span className="serif">off the grid.</span>
          </h1>
          <p className="page-lead">
            The address you followed does not exist on this site. The app and
            the release are still here — jump back to the homepage or go
            straight to the Android download.
          </p>
          <div className="hero-actions !mt-8">
            <a className="btn btn-light btn-lg" href="/">
              <Home size={16} />
              Back to home
            </a>
            <a className="btn btn-outline btn-lg" href={RELEASE.downloadUrl}>
              Download for Android
              <ArrowRight size={15} />
            </a>
          </div>
          <div className="hero-meta">
            <span>Version {RELEASE.version}</span>
            <span>Android 7.0+</span>
            <span>{RELEASE.apkSize}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
