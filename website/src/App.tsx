import type {ReactNode} from 'react';

import {SiteFooter} from './components/SiteFooter';
import {SiteHeader, type PageId} from './components/SiteHeader';

export function App({page, children}: {page: PageId; children: ReactNode}) {
  return (
    <div className="min-h-screen">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="site-noise" aria-hidden="true" />
      <SiteHeader current={page} />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}
