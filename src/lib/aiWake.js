/*
 * The mouse's pearl wake, across every page of the AI subdomain (user,
 * 2026-11-14): the same liquid as the comets in the home's swirl
 * (lib/aiSheen), whole at the pointer, drawn out behind it, wider the faster
 * it moves and gone soon after it stops. It lies over the page on a canvas
 * of its own that takes no clicks, and sleeps while the mouse is still.
 *
 * attachPearlWake() → cleanup. Nothing on touch screens, under
 * prefers-reduced-motion, or without WebGL.
 */
import { createSheen } from './aiSheen.js';

// How long the wake lasts behind the pointer, in ms.
const WAKE_MS = 700;

export function attachPearlWake() {
  if (
    !window.matchMedia('(pointer: fine)').matches ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return () => {};
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'ai-wake';
  canvas.setAttribute('aria-hidden', 'true');
  // Set here rather than in a stylesheet, as every page of the subdomain has it.
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '60',
  });
  document.body.append(canvas);
  // A thinner thread than the comets, tearing into drops where it thins.
  const sheen = createSheen(canvas, { level: 0.42, solid: 0.85 });
  if (!sheen) {
    canvas.remove();
    return () => {};
  }
  sheen.resize();

  // The pointer's recent path on screen, { x, y, at }.
  const wake = [];
  let frame = 0;

  function draw() {
    const now = performance.now();
    while (wake.length && now - wake[0].at > WAKE_MS) {
      wake.shift();
    }
    const width = window.innerWidth;
    const height = window.innerHeight;
    const base = Math.min(width, height);
    const clock = now / 1000;
    const mask = sheen.mask;
    sheen.begin(width, height);
    mask.strokeStyle = '#ffffff';
    const span = Math.max(1, wake.length - 1);
    for (let index = 1; index < wake.length; index += 1) {
      const from = wake[index - 1];
      const to = wake[index];
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      const speed = Math.min(1, length / 40);
      // A fast mouse jumps; the gap is filled in short steps, so the wake
      // stays one smooth body rather than a string of beads.
      const pieces = Math.max(1, Math.ceil(length / 5));
      let last = from;
      for (let piece = 1; piece <= pieces; piece += 1) {
        const share = piece / pieces;
        const at = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
        const time = from.at + (to.at - from.at) * share;
        const fresh = Math.max(0, 1 - (now - time) / WAKE_MS);
        const along = (index - 1 + share) / span;
        const swell = 0.85 + 0.15 * Math.sin(along * 4 - clock * 1.5);
        mask.globalAlpha = fresh ** 1.3 * 0.8;
        mask.lineWidth = base * 0.03 * (0.25 + 0.75 * fresh) * swell * (0.7 + 0.5 * speed);
        mask.beginPath();
        mask.moveTo(last.x, last.y);
        mask.lineTo(at.x, at.y);
        mask.stroke();
        last = at;
      }
    }
    sheen.render(clock);
    // Once the wake has gone, the last frame drawn is an empty one: rest.
    frame = wake.length ? requestAnimationFrame(draw) : 0;
  }

  function onPointerMove(event) {
    if (event.pointerType !== 'mouse') {
      return;
    }
    wake.push({ x: event.clientX, y: event.clientY, at: performance.now() });
    if (!frame) {
      frame = requestAnimationFrame(draw);
    }
  }

  function onResize() {
    sheen.resize();
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', onResize);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    canvas.remove();
  };
}
