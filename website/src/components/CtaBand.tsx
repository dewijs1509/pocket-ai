import type {ReactNode} from 'react';
import {ArrowRight, Download} from 'lucide-react';

import {Reveal} from './Reveal';

export function CtaBand({
  kicker = 'Android release',
  title,
  copy,
  primaryHref = '/download',
  primaryLabel = 'Download POCKET AI',
  secondaryHref = '/documentation',
  secondaryLabel = 'Read the documentation',
}: {
  kicker?: string;
  title: ReactNode;
  copy: ReactNode;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}) {
  return (
    <section className="section-tight">
      <div className="shell">
        <Reveal>
          <div className="cta-band">
            <div>
              <span className="kicker">{kicker}</span>
              <h2>{title}</h2>
              <p>{copy}</p>
            </div>
            <div className="cta-band-actions">
              <a className="btn btn-light btn-lg" href={primaryHref}>
                <Download size={17} />
                {primaryLabel}
              </a>
              <a className="btn btn-outline btn-lg" href={secondaryHref}>
                {secondaryLabel}
                <ArrowRight size={15} className="arrow" />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
