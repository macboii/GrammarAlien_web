import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    // _redirects를 dist에 복사 (Cloudflare Pages SPA fallback)
    copyPublicDir: true,
  },
});
