import type {MouseEvent} from 'react';
import {ArrowRight, Check} from 'lucide-react';

import {FEATURES, type Feature, type FeatureId} from '../data/features';
import {FeatureVisual} from './FeatureVisual';
import {Reveal} from './Reveal';

const SPAN: Record<FeatureId, string> = {
  chat: 'bento-cell-7',
  models: 'bento-cell-5',
  agents: 'bento-cell-4',
  research: 'bento-cell-4',
  workflows: 'bento-cell-4',
  voice: 'bento-cell-4',
  documents: 'bento-cell-4',
  git: 'bento-cell-4',
  privacy: 'bento-cell-12',
};

function handleGlow(event: MouseEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 100;
  const y = ((event.clientY - rect.top) / rect.height) * 100;
  event.currentTarget.style.setProperty('--gx', `${x}%`);
  event.currentTarget.style.setProperty('--gy', `${y}%`);
}

function FeatureCard({
  feature,
  index,
}: {
  feature: Feature;
  index: number;
}) {
  const Icon = feature.icon;
  return (
    <Reveal className={`bento-cell ${SPAN[feature.id]}`} delay={(index % 3) * 0.055}>
      <article className="bento-card" onMouseMove={handleGlow}>
        <div className="bento-top">
          <div className="feature-icon">
            <Icon size={20} strokeWidth={1.7} />
          </div>
          <span className="feature-index">{feature.number} / 09</span>
        </div>
        <h3>{feature.name}</h3>
        <p>{feature.short}</p>
        <div className="bento-visual">
          <FeatureVisual id={feature.id} />
        </div>
        <a className="bento-link" href={`/features#${feature.id}`}>
          Explore {feature.name}
          <ArrowRight size={13} />
        </a>
      </article>
    </Reveal>
  );
}

export function BentoGrid() {
  const regular = FEATURES.filter(feature => feature.id !== 'privacy');
  const privacy = FEATURES.find(feature => feature.id === 'privacy') as Feature;
  const PrivacyIcon = privacy.icon;

  return (
    <div className="bento">
      {regular.map((feature, index) => (
        <FeatureCard key={feature.id} feature={feature} index={index} />
      ))}

      <Reveal className="bento-cell bento-cell-12">
        <article className="bento-card !min-h-0" onMouseMove={handleGlow}>
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
            <div>
              <div className="bento-top">
                <div className="feature-icon">
                  <PrivacyIcon size={20} strokeWidth={1.7} />
                </div>
                <span className="feature-index">{privacy.number} / 09</span>
              </div>
              <span className="kicker kicker-muted">Built into the foundation</span>
              <h3 className="!mt-3 !text-[clamp(1.55rem,2.8vw,2.25rem)]">
                {privacy.name}
              </h3>
              <p className="!max-w-[560px]">{privacy.description}</p>
              <ul className="check-list !mt-5 grid gap-2 sm:grid-cols-2">
                {privacy.points.map(point => (
                  <li key={point}>
                    <Check size={13} />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <a className="bento-link" href="/features#privacy">
                Read how privacy works
                <ArrowRight size={13} />
                <span className="sr-only"> — privacy and local processing</span>
              </a>
            </div>
            <div className="bento-visual !mt-0 !pt-0">
              <FeatureVisual id="privacy" />
            </div>
          </div>
        </article>
      </Reveal>
    </div>
  );
}
