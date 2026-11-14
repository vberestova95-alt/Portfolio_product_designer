/*
 * Cube faces drawn by hand for a case: one picture of six faces laid out as
 * lib/cubeNet.js describes (template: docs/cube-faces/template.png), saved
 * as src/assets/cube-faces/<case path>.png — e.g. cat-app.png for /cat-app.
 * A case with one shows it on the big cube and its small ones; the rest keep
 * their picked details (data/aiLandingDetails.js).
 */
const files = import.meta.glob('../assets/cube-faces/*.{png,webp,jpg}', {
  eager: true,
  import: 'default',
});

export const aiCubeFaces = Object.fromEntries(
  Object.entries(files).map(([path, src]) => [
    `/${path.split('/').pop().replace(/\.\w+$/, '')}`,
    src,
  ]),
);
