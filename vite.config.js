import { defineConfig } from 'vite';

// The analytics dashboard (stats.html) ships with whatever runs on
// vberestova.com — the full portfolio, and since 2026-12-05 the AI portfolio;
// the standalone case on Netlify has no API behind it.
const caseOnly = process.env.VITE_CASE_ONLY === 'true';
const aiOnly = process.env.VITE_AI_ONLY === 'true';

export default defineConfig({
  base: '/',
  build: {
    // The AI portfolio builds next to the main site, never over it.
    outDir: aiOnly ? 'dist-ai' : 'dist',
    rollupOptions: {
      input: caseOnly ? { main: 'index.html' } : { main: 'index.html', stats: 'stats.html' },
    },
  },
});
