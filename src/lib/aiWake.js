/*
 * The mouse's mercury wake, across every page of the AI subdomain (user,
 * 2026-11-14, as mercury 2026-11-18): the same liquid as the comets in the
 * home's swirl (lib/aiSheen), and heavy as mercury is (user, 2026-11-18):
 * dense, slow to run, splitting as it moves and gathering into balls. A
 * round drop follows the pointer on a spring, lagging and running on a
 * little past where it stops; behind it a thread along a smooth curve, left
 * lying where it was drawn, that here and there pinches into a row of beads;
 * and on a quick move, balls thrown off that roll on, slow and are gone.
 * A drop that runs into one of the few beads of the home's swirl the swirl
 * offers (setWakeHosts, user 2026-11-18), or a bead that floats through the
 * wake, catches some on its edge and drags it along behind, drawn out into a
 * neck, until it tears away.
 * Held over the open cube at the bottom of the home (setWakeSink, user
 * 2026-11-18), the drop runs off into it, a ball at a time, drawn into the
 * opening, for as long as the pointer stays there.
 * It lies over the page on a canvas of its own that takes no clicks, and
 * sleeps once everything has settled.
 *
 * attachPearlWake() → cleanup. Nothing on touch screens, under
 * prefers-reduced-motion, or without WebGL.
 */
import { createSheen } from './aiSheen.js';

// How long the thread lasts behind the drop, in ms.
const WAKE_MS = 1600;
// The spring the drop follows the pointer on: its pull, and how much of its
// speed it keeps each frame — a little under critical, so it just overshoots.
// A heavier one drew the wake back into the pointer (user, 2026-11-18).
const PULL = 0.16;
const KEEP = 0.68;
// How long a thrown ball lives, in ms, and how much speed it keeps a frame:
// it keeps its shape to the last.
const DROP_MS = 700;
const DROP_KEEP = 0.9;
// How far apart the beads the thread pinches into lie, in drop widths.
const BEAD_GAP = 2.8;
// Steps along the curve, in CSS pixels.
const STEP = 3;
// How long a drop hangs on a bead before it tears away, in ms, and how many
// may hang at once.
const STICK_MS = 3200;
const STICK_MAX = 6;
// How soon a bead may catch again once its drop has gone, in ms.
const STICK_REST = 1000;
// How often a ball runs off into the open cube, in ms.
const POUR_MS = 55;

// The beads the drops may catch on, { id, x, y, radius, dx, dy } in the
// window's pixels, (dx, dy) the way each is moving, and when they were last
// placed: a swirl that has stopped drawing leaves them stale.
let hosts = [];
let hostsAt = 0;

export function setWakeHosts(list) {
  hosts = list;
  hostsAt = performance.now();
}

// Where the mercury may be poured: { area() → the box the pointer pours
// from, mouth() → { x, y, width } of the opening, land() for each ball that
// falls in }, in the window's pixels, or null.
let sink = null;

export function setWakeSink(next) {
  sink = next;
}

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
  // drawn at full size on a finer mask, so its edge stays smooth. Rounded up
  // to a ball on top and with no wet haze round it: mercury wets nothing, so
  // it meets the page only along a sharp rim it rolls under (user, 2026-11-18).
  const sheen = createSheen(canvas, { level: 0.42, solid: 0.97, side: 1024, scale: 1, dome: 1, spill: 0 });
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
  // Drops caught on beads, { id, angle, x, y, vx, vy, size, at }, and when
  // each bead last let one go.
  const stuck = [];
  const caught = new Map();
  let started = false;
  let thrown = 0;
  let poured = 0;
  // How lively the liquid is: up at once with speed, ebbing away at rest.
  let energy = 0;
  // How far the drop has run in all, so the beads stay where they were left.
  let run = 0;
  let frame = 0;

  // Catches a drop at (x, y) on a bead it has run into, if one is free there.
  function catchOn(x, y, size, now) {
    if (now - hostsAt > 250 || stuck.length >= STICK_MAX) {
      return false;
    }
    for (const host of hosts) {
      if (
        Math.hypot(x - host.x, y - host.y) > host.radius * 1.15 ||
        stuck.some((drop) => drop.id === host.id) ||
        now - (caught.get(host.id) ?? -Infinity) < STICK_REST
      ) {
        continue;
      }
      stuck.push({ id: host.id, angle: Math.atan2(y - host.y, x - host.x), x, y, vx: 0, vy: 0, size, at: now });
      return true;
    }
    return false;
  }

  // Each caught drop hangs off its bead's edge and trails behind it, swaying
  // on its neck; it tears away once its time is up or the bead has gone —
  // missing for longer than a moment, as a bead passing behind the text is.
  function hang(now) {
    const fresh = now - hostsAt <= 250;
    for (let index = stuck.length - 1; index >= 0; index -= 1) {
      const drop = stuck[index];
      const found = fresh ? hosts.find((item) => item.id === drop.id) : null;
      if (found) {
        drop.host = found;
        drop.seen = now;
      }
      const host = drop.host;
      if (!host || now - (drop.seen ?? drop.at) > 400 || now - drop.at > STICK_MS) {
        drops.push({ x: drop.x, y: drop.y, vx: drop.vx * 0.5, vy: drop.vy * 0.5, size: drop.size, at: now });
        caught.set(drop.id, now);
        stuck.splice(index, 1);
        continue;
      }
      drop.anchor = {
        x: host.x + Math.cos(drop.angle) * host.radius * 0.7,
        y: host.y + Math.sin(drop.angle) * host.radius * 0.7,
      };
      const reach = host.radius * (0.85 + 0.3 * Math.sin((now - drop.at) / 420 + drop.id));
      const sway = Math.sin((now - drop.at) / 610 + drop.id * 2) * host.radius * 0.25;
      const target = {
        x: drop.anchor.x - host.dx * reach - host.dy * sway,
        y: drop.anchor.y - host.dy * reach + host.dx * sway,
      };
      drop.vx = (drop.vx + (target.x - drop.x) * 0.06) * 0.82;
      drop.vy = (drop.vy + (target.y - drop.y) * 0.06) * 0.82;
      drop.x += drop.vx;
      drop.y += drop.vy;
    }
  }

  function step(now) {
    head.vx = (head.vx + (pointer.x - head.x) * PULL) * KEEP;
    head.vy = (head.vy + (pointer.y - head.y) * PULL) * KEEP;
    head.x += head.vx;
    head.y += head.vy;
    const speed = Math.hypot(head.vx, head.vy);
    energy = Math.max(energy * 0.93, Math.min(1, speed / 6));
    // Over the open cube it keeps flowing, even with the mouse at rest, and
    // a ball runs off it into the opening every so often.
    const area = sink?.area();
    const pouring =
      area &&
      pointer.x >= area.left &&
      pointer.x <= area.right &&
      pointer.y >= area.top &&
      pointer.y <= area.bottom;
    if (pouring) {
      energy = Math.max(energy, 0.7);
      if (now - poured > POUR_MS) {
        poured = now;
        drops.push({
          x: head.x,
          y: head.y,
          vx: head.vx * 0.3 + (Math.random() - 0.5) * 1.5,
          vy: head.vy * 0.3 - 1 - Math.random(),
          size: 0.45 + Math.random() * 0.3,
          at: now,
          pour: true,
        });
      }
    }
    run += speed;
    path.push({ x: head.x, y: head.y, at: now, speed, energy, run });
    while (path.length && now - path[0].at > WAKE_MS) {
      path.shift();
    }
    // A quick move throws a ball off to one side, now and then: too heavy
    // to keep up, it parts from the rest.
    if (speed > 14 && now - thrown > 60) {
      thrown = now;
      const side = Math.random() < 0.5 ? -1 : 1;
      const spread = 0.25 + Math.random() * 0.35;
      drops.push({
        x: head.x,
        y: head.y,
        vx: head.vx * 0.55 - head.vy * spread * side * 0.5,
        vy: head.vy * 0.55 + head.vx * spread * side * 0.5,
        size: 0.5 + Math.random() * 0.45,
        at: now,
      });
    }
    const mouth = sink?.mouth();
    for (let index = drops.length - 1; index >= 0; index -= 1) {
      const drop = drops[index];
      // A poured ball is drawn into the opening and gone once it is in.
      if (drop.pour) {
        if (!mouth || now - drop.at > 2000) {
          drops.splice(index, 1);
          continue;
        }
        drop.vx = (drop.vx + (mouth.x - drop.x) * 0.03) * 0.86;
        drop.vy = (drop.vy + (mouth.y - drop.y) * 0.03 + 0.35) * 0.86;
        drop.x += drop.vx;
        drop.y += drop.vy;
        if (Math.hypot(mouth.x - drop.x, mouth.y - drop.y) < mouth.width * 0.2) {
          drops.splice(index, 1);
          sink.land();
        }
        continue;
      }
      drop.x += drop.vx;
      drop.y += drop.vy;
      drop.vx *= DROP_KEEP;
      drop.vy *= DROP_KEEP;
      if (now - drop.at > DROP_MS || catchOn(drop.x, drop.y, drop.size, now)) {
        drops.splice(index, 1);
      }
    }
    // The drop at the pointer leaves a little of itself on a bead it runs over.
    if (energy > 0.4) {
      catchOn(head.x, head.y, 0.7, now);
    }
    // And a bead the swirl carries through the wake left lying picks some up.
    for (let index = 0; index < path.length; index += 3) {
      const point = path[index];
      if (point.energy > 0.2 && now - point.at < WAKE_MS * 0.8) {
        catchOn(point.x, point.y, 0.7, now);
      }
    }
    hang(now);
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
    // as the drop was going fast there. It lies where it was left, keeping
    // its width until it is nearly gone; here and there along it — not all
    // the way — a stretch pinches at even steps into round beads.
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
        const full =
          base * 0.5 * (0.8 + 0.3 * pace) * lively * (0.75 + 0.25 * fresh) * Math.min(1, fresh * 5);
        const reach = b.run + (c.run - b.run) * share;
        const through = ((reach / (base * 0.5 * BEAD_GAP)) % 1) * 2 - 1;
        const bead = Math.sqrt(Math.max(0, 1 - 1.5 * Math.abs(through)));
        // Which stretches break: a slow, uneven rise and fall along the way.
        const breaks = 0.5 + 0.5 * Math.sin(reach / 170) * Math.sin(reach / 97 + 1.3);
        const split =
          Math.min(1, Math.max(0, (breaks - 0.5) / 0.2)) * Math.min(1, Math.max(0, (0.8 - fresh) / 0.3));
        const radius = full * (bead + (1 - bead) * (1 - split) * 0.85);
        mask.globalAlpha = 1;
        mask.beginPath();
        mask.arc(at.x, at.y, radius, 0, Math.PI * 2);
        mask.fill();
      }
    }

    // The drop at the pointer, round and full, a little drawn out as it runs.
    if (energy > 0.02) {
      const stretch = Math.min(0.25, speed / 90);
      const angle = Math.atan2(head.vy, head.vx);
      mask.globalAlpha = 1;
      mask.beginPath();
      mask.ellipse(head.x, head.y, base * 0.62 * energy * (1 + stretch), base * 0.62 * energy * (1 - stretch * 0.4), angle, 0, Math.PI * 2);
      mask.fill();
    }

    // The thrown balls, whole as they roll and slow, gone only at the last.
    for (const drop of drops) {
      const life = drop.pour ? 1 : 1 - (now - drop.at) / DROP_MS;
      mask.globalAlpha = 1;
      mask.beginPath();
      mask.arc(drop.x, drop.y, base * 0.5 * drop.size * Math.min(1, life * 4), 0, Math.PI * 2);
      mask.fill();
    }

    // The caught drops: a film on the bead's edge drawn out into a neck, and
    // the drop swelling again at its end. They swell in as they catch and
    // thin out just before they tear.
    for (const drop of stuck) {
      if (!drop.anchor) {
        continue;
      }
      const held = now - drop.at;
      const full = Math.min(1, held / 250) * Math.min(1, (STICK_MS - held) / 400 + 0.35);
      const size = base * 0.5 * drop.size * full;
      const run = Math.hypot(drop.x - drop.anchor.x, drop.y - drop.anchor.y);
      const pieces = Math.max(1, Math.ceil(run / STEP));
      mask.globalAlpha = 1;
      for (let piece = 0; piece <= pieces; piece += 1) {
        const share = piece / pieces;
        const neck = 1 - 0.55 * Math.sin(Math.PI * Math.min(1, share * 1.15));
        mask.beginPath();
        mask.arc(
          drop.anchor.x + (drop.x - drop.anchor.x) * share,
          drop.anchor.y + (drop.y - drop.anchor.y) * share,
          size * (0.7 + 0.5 * share) * neck,
          0,
          Math.PI * 2,
        );
        mask.fill();
      }
    }

    sheen.render(now / 1000);
    // Rest once the liquid has drained away and the drops have gone.
    if (
      energy < 0.02 &&
      !drops.length &&
      !stuck.length &&
      path.every((point) => point.energy < 0.02)
    ) {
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
