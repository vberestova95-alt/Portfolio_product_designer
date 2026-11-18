/*
 * The mouse's mercury wake, across every page of the AI subdomain (user,
 * 2026-11-14, as mercury 2026-11-18): the same liquid as the comets in the
 * home's swirl (lib/aiSheen). A round drop follows the pointer on a spring,
 * lagging and running on a little past where it stops; behind it a thread
 * drawn along a smooth curve, thinning as it ages; and on a quick move,
 * drops thrown off that roll on, slow, shrink and run back into the thread.
 * It lies over the page on a canvas of its own that takes no clicks, and
 * sleeps once everything has settled.
 *
 * attachPearlWake() → cleanup. Nothing on touch screens, under
 * prefers-reduced-motion, or without WebGL.
 */
import { createSheen } from './aiSheen.js';

// How long the thread lasts behind the drop, in ms.
const WAKE_MS = 650;
// The spring the drop follows the pointer on: its pull, and how much of its
// speed it keeps each frame — a little under critical, so it just overshoots.
const PULL = 0.16;
const KEEP = 0.68;
// How long a thrown drop lives, in ms, and how much speed it keeps a frame.
const DROP_MS = 700;
const DROP_KEEP = 0.9;
// Steps along the curve, in CSS pixels.
const STEP = 3;

// A point `t` of the way along a Catmull-Rom curve through b and c.
function along(a, b, c, d, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const at = (p0, p1, p2, p3) =>
    0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
  return { x: at(a.x, b.x, c.x, d.x), y: at(a.y, b.y, c.y, d.y) };
}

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
  // A thinner thread than the comets, tearing into drops where it thins, and
  // drawn at full size on a finer mask, so its edge stays smooth.
  const sheen = createSheen(canvas, { level: 0.42, solid: 0.88, side: 1024, scale: 1 });
  if (!sheen) {
    canvas.remove();
    return () => {};
  }
  sheen.resize();

  const pointer = { x: 0, y: 0 };
  const head = { x: 0, y: 0, vx: 0, vy: 0 };
  // The drop's recent path, { x, y, at, speed }, and the drops thrown off.
  const path = [];
  const drops = [];
  let started = false;
  let thrown = 0;
  // How lively the liquid is: up at once with speed, ebbing away at rest.
  let energy = 0;
  let frame = 0;

  function step(now) {
    head.vx = (head.vx + (pointer.x - head.x) * PULL) * KEEP;
    head.vy = (head.vy + (pointer.y - head.y) * PULL) * KEEP;
    head.x += head.vx;
    head.y += head.vy;
    const speed = Math.hypot(head.vx, head.vy);
    energy = Math.max(energy * 0.93, Math.min(1, speed / 6));
    path.push({ x: head.x, y: head.y, at: now, speed, energy });
    while (path.length && now - path[0].at > WAKE_MS) {
      path.shift();
    }
    // A quick move throws a drop off to one side, now and then.
    if (speed > 18 && now - thrown > 70) {
      thrown = now;
      const side = Math.random() < 0.5 ? -1 : 1;
      const spread = 0.25 + Math.random() * 0.35;
      drops.push({
        x: head.x,
        y: head.y,
        vx: head.vx * 0.55 - head.vy * spread * side * 0.5,
        vy: head.vy * 0.55 + head.vx * spread * side * 0.5,
        size: 0.45 + Math.random() * 0.4,
        at: now,
      });
    }
    for (let index = drops.length - 1; index >= 0; index -= 1) {
      const drop = drops[index];
      drop.x += drop.vx;
      drop.y += drop.vy;
      drop.vx *= DROP_KEEP;
      drop.vy *= DROP_KEEP;
      if (now - drop.at > DROP_MS) {
        drops.splice(index, 1);
      }
    }
    return speed;
  }

  function draw() {
    const now = performance.now();
    const speed = step(now);
    const width = window.innerWidth;
    const height = window.innerHeight;
    const base = Math.min(width, height) * 0.03;
    const mask = sheen.mask;
    sheen.begin(width, height);
    mask.fillStyle = '#ffffff';

    // The thread: discs along a smooth curve through the path, each as wide
    // as the liquid is fresh there and as fast as the drop was going.
    for (let index = 1; index < path.length; index += 1) {
      const a = path[Math.max(0, index - 2)];
      const b = path[index - 1];
      const c = path[index];
      const d = path[Math.min(path.length - 1, index + 1)];
      const pieces = Math.max(1, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / STEP));
      for (let piece = 0; piece < pieces; piece += 1) {
        const share = piece / pieces;
        const at = along(a, b, c, d, share);
        const age = now - (b.at + (c.at - b.at) * share);
        const fresh = Math.max(0, 1 - age / WAKE_MS);
        const pace = Math.min(1, (b.speed + (c.speed - b.speed) * share) / 30);
        const lively = b.energy + (c.energy - b.energy) * share;
        const radius = base * 0.5 * (0.2 + 0.8 * fresh ** 0.8) * (0.75 + 0.4 * pace) * lively;
        mask.globalAlpha = Math.min(1, fresh ** 1.2 * 0.95);
        mask.beginPath();
        mask.arc(at.x, at.y, radius, 0, Math.PI * 2);
        mask.fill();
      }
    }

    // The drop at the pointer, round and full, a little drawn out as it runs.
    if (energy > 0.02) {
      const stretch = Math.min(0.5, speed / 60);
      const angle = Math.atan2(head.vy, head.vx);
      mask.globalAlpha = 1;
      mask.beginPath();
      mask.ellipse(head.x, head.y, base * 0.62 * energy * (1 + stretch), base * 0.62 * energy * (1 - stretch * 0.4), angle, 0, Math.PI * 2);
      mask.fill();
    }

    // The thrown drops, shrinking as they slow.
    for (const drop of drops) {
      const life = 1 - (now - drop.at) / DROP_MS;
      mask.globalAlpha = Math.min(1, life * 1.4);
      mask.beginPath();
      mask.arc(drop.x, drop.y, base * 0.5 * drop.size * (0.35 + 0.65 * life), 0, Math.PI * 2);
      mask.fill();
    }

    sheen.render(now / 1000);
    // Rest once the liquid has drained away and the drops have gone.
    if (energy < 0.02 && !drops.length && path.every((point) => point.energy < 0.02)) {
      path.length = 0;
      energy = 0;
      sheen.begin(width, height);
      sheen.render(now / 1000);
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(draw);
  }

  function onPointerMove(event) {
    if (event.pointerType !== 'mouse') {
      return;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!started) {
      started = true;
      head.x = pointer.x;
      head.y = pointer.y;
    }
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
