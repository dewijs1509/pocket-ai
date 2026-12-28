import {ArrowUpRight} from 'lucide-react';

import {RELEASE} from '../data/release';
import {Brand} from './Logo';
import {GitHubIcon} from './GitHubIcon';

const PRODUCT_LINKS = [
  {href: '/features', label: 'Features'},
  {href: '/download', label: 'Download for Android'},
  {href: '/changelog', label: 'Changelog'},
  {href: '/about', label: 'About POCKET AI'},
];

const RESOURCE_LINKS = [
  {href: '/documentation', label: 'Documentation'},
  {href: '/privacy', label: 'Privacy policy'},
  {href: RELEASE.licenseUrl, label: 'Open source', external: true},
  {href: RELEASE.githubUrl, label: 'GitHub', external: true},
  {href: RELEASE.newIssueUrl, label: 'Contact & issues', external: true},
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-grid">
          <div className="footer-brand">
            <a href="/" aria-label="POCKET AI home">
              <Brand size={38} />
            </a>
            <p>
              A private-first AI workspace for Android. Local models, focused
              tools and clear boundaries — built to be owned, not rented.
            </p>
            <div className="footer-status">
              <span className="status-dot" />
              v{RELEASE.version} · Android release live
            </div>
          </div>

          <div className="footer-col">
            <h3>Product</h3>
            <ul>
              {PRODUCT_LINKS.map(link => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h3>Resources</h3>
            <ul>
              {RESOURCE_LINKS.map(link => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target={link.external ? '_blank' : undefined}
                    rel={link.external ? 'noopener noreferrer' : undefined}>
                    {link.label}
                    {link.label === 'GitHub' ? <GitHubIcon size={12} /> : null}
                    {link.external && link.label !== 'GitHub' ? (
                      <ArrowUpRight size={12} />
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © 2026 POCKET AI. Independent open-source project under the{' '}
            <a href={RELEASE.licenseUrl} target="_blank" rel="noopener noreferrer">
              MIT License
            </a>
            .
          </span>
          <span>
            Built on PocketPal AI {RELEASE.base.replace('PocketPal AI ', '')}. Not
            affiliated with or endorsed by PocketPal AI. ·{' '}
            <a href="/download#verify">Verify release</a>
          </span>
        </div>
      </div>
      <div className="footer-wordmark" aria-hidden="true">
        POCKET <span>AI</span>
      </div>
    </footer>
  );
}
