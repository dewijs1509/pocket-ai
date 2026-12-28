import type {ReactNode} from 'react';

export function PageHero({
  kicker,
  title,
  lead,
  meta,
}: {
  kicker: string;
  title: ReactNode;
  lead: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <section className="page-hero">
      <div className="grid-overlay" aria-hidden="true" />
      <div
        className="orb orb-violet"
        style={{width: 520, height: 520, left: '-160px', top: '-180px'}}
        aria-hidden="true"
      />
      <div
        className="orb orb-sky"
        style={{width: 420, height: 420, right: '-120px', top: '10%'}}
        aria-hidden="true"
      />
      <div className="shell">
        <div className="page-hero-content">
          <span className="kicker">{kicker}</span>
          <h1 className="page-title">{title}</h1>
          <p className="page-lead">{lead}</p>
          {meta ? <div className="page-hero-meta">{meta}</div> : null}
        </div>
      </div>
    </section>
  );
}
