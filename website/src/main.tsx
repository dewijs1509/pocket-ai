import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/jetbrains-mono/index.css';
import './styles.css';

import {StrictMode, type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';

import {App} from './App';
import type {PageId} from './components/SiteHeader';
import {AboutPage} from './pages/AboutPage';
import {ChangelogPage} from './pages/ChangelogPage';
import {DocumentationPage} from './pages/DocumentationPage';
import {DownloadPage} from './pages/DownloadPage';
import {FeaturesPage} from './pages/FeaturesPage';
import {HomePage} from './pages/HomePage';
import {NotFoundPage} from './pages/NotFoundPage';
import {PrivacyPage} from './pages/PrivacyPage';

const PAGES: Record<
  string,
  {id: PageId; title: string; render: () => ReactNode}
> = {
  home: {id: 'home', title: 'POCKET AI', render: () => <HomePage />},
  features: {id: 'features', title: 'Features', render: () => <FeaturesPage />},
  download: {id: 'download', title: 'Download', render: () => <DownloadPage />},
  changelog: {
    id: 'changelog',
    title: 'Changelog',
    render: () => <ChangelogPage />,
  },
  documentation: {
    id: 'documentation',
    title: 'Documentation',
    render: () => <DocumentationPage />,
  },
  privacy: {id: 'privacy', title: 'Privacy', render: () => <PrivacyPage />},
  about: {id: 'about', title: 'About', render: () => <AboutPage />},
  'not-found': {
    id: 'not-found',
    title: 'Page not found',
    render: () => <NotFoundPage />,
  },
};

const key = document.documentElement.dataset.page ?? 'not-found';
const page = PAGES[key] ?? PAGES['not-found'];

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = createRoot(rootElement);
  if (PAGES[key]) {
    root.render(
      <StrictMode>
        <App page={page.id}>{page.render()}</App>
      </StrictMode>,
    );
  } else {
    // Unknown page key: show the 404 view without changing the static title.
    root.render(
      <StrictMode>
        <App page="not-found">{page.render()}</App>
      </StrictMode>,
    );
  }
}
