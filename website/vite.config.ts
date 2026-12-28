import {fileURLToPath, URL} from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    rollupOptions: {
      input: {
        home: page('./index.html'),
        features: page('./features/index.html'),
        download: page('./download/index.html'),
        changelog: page('./changelog/index.html'),
        documentation: page('./documentation/index.html'),
        privacy: page('./privacy/index.html'),
        about: page('./about/index.html'),
        notFound: page('./404.html'),
      },
    },
  },
});
