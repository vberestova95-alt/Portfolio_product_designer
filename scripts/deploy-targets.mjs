/*
 * One build, two deploys.
 *
 * The default target is the full portfolio on vseisele.site. index.html and
 * everything in public/ already carry its values, so that target needs no
 * rewriting after a build — what ships is what is committed.
 *
 * Setting VITE_CASE_ONLY=true (netlify.toml does this for its production
 * context) builds the standalone Pet Injection Tracker page on its own domain
 * instead. That target has to override the head metadata, robots.txt and
 * sitemap.xml inside dist/, otherwise the two deploys claim each other's URLs
 * and compete in search results.
 *
 * The same flag is read by the app itself (src/App.jsx) to collapse routing
 * down to the single case page.
 *
 * VITE_AI_ONLY=true (`npm run build:ai`) builds the AI portfolio for its own
 * subdomain into dist-ai/: the landing at /, the cases its cards open, and its
 * own head metadata, robots.txt and sitemap.xml.
 */

const portfolio = {
  id: 'portfolio',
  origin: 'https://vseisele.site',
  /*
   * Routes that get a pre-rendered index.html so a direct hit or a shared link
   * resolves without the host rewriting it. Pet Injection Tracker is
   * deliberately absent: it publishes on its own domain, not as a portfolio
   * route. Keep this in step with the rewrites in vercel.json.
   */
  routes: [
    'ai-portfolio',
    'ai-projects',
    'betboom-gamification-hub',
    'betboom-pass',
    'cat-app',
    'design-concepts',
    'design-cringe',
    'ds-plugins',
    'experience',
    // Reached only from the AI portfolio landing; kept out of sitemap.xml.
    'genetics-audit',
    'iquoto',
    'kokoc-group',
    'privacy',
    // Reached only from the AI portfolio landing; kept out of sitemap.xml.
    'spotless',
    'yandex-turkey',
  ],
  // Nothing to patch — see the note above.
  metadata: null,
}

const petInjectionTracker = {
  id: 'pet-injection-tracker',
  origin: 'https://pet-injection-tracker.netlify.app',
  routes: ['pet-injection-tracker'],
  metadata: {
    path: '/pet-injection-tracker',
    title: 'Pet Injection Tracker - Case Study',
    description:
      'Standalone case study for Pet Injection Tracker, a pet health side project designed to make recurring injections easier to log, share, and follow.',
    openGraphTitle: 'Pet Injection Tracker - Case Study',
    openGraphDescription:
      'Standalone case study for Pet Injection Tracker, a pet health side project designed to make recurring injections easier to log, share, and follow.',
  },
}

/*
 * The AI portfolio is the site on vseisele.site since 2026-12-05 (the
 * previous full portfolio is archived in its own repository). Routes are the
 * cases its list and cards open (keep in step with App.jsx), the concepts
 * archive and the privacy page, plus the old addresses that still resolve:
 * /ai-portfolio and /ai-projects (to the landing) and /experience. The
 * landing itself is dist-ai/index.html.
 */
const aiPortfolioSite = {
  id: 'ai-portfolio',
  origin: 'https://vseisele.site',
  outDir: 'dist-ai',
  routes: [
    'ai-portfolio',
    'ai-projects',
    'betboom-gamification-hub',
    'betboom-pass',
    'cat-app',
    'design-concepts',
    'design-cringe',
    'ds-plugins',
    'experience',
    'genetics-audit',
    'iquoto',
    'kokoc-group',
    'privacy',
    'spotless',
    'yandex-turkey',
  ],
  // The privacy page is reachable but not worth indexing here.
  sitemap: [
    '',
    'spotless',
    'genetics-audit',
    'ds-plugins',
    'cat-app',
    'design-cringe',
    'betboom-pass',
    'betboom-gamification-hub',
    'kokoc-group',
    'iquoto',
    'yandex-turkey',
    'design-concepts',
  ],
  // The head stays the portfolio's own, as committed in index.html: the
  // main domain still introduces a product designer, not "AI Portfolio"
  // (user, 2026-12-05).
  metadata: null,
  // Its own Yandex.Metrika counter (user, 2026-12-07), swapped into the
  // error pages; src/lib/metrika.js picks it for the app.
  metrika: { from: 110240395, to: 114939079 },
}

export function resolveDeployTarget(env = process.env) {
  if (env.VITE_AI_ONLY === 'true') {
    return aiPortfolioSite
  }

  return env.VITE_CASE_ONLY === 'true' ? petInjectionTracker : portfolio
}

// Where the build landed: dist/ unless the target builds elsewhere.
export function resolveDistDirectory(target) {
  return new URL(`../${target.outDir ?? 'dist'}/`, import.meta.url)
}
