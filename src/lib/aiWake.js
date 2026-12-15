/*
 * The mouse's mercury wake, across every page of the AI subdomain (user,
 * 2026-11-14, as mercury 2026-11-18): the same liquid as the comets in the
 * home's swirl (lib/aiSheen), and heavy as mercury is (user, 2026-11-18).
 * A round drop follows the pointer on a spring, lagging and running on a
 * little past where it stops, and sheds mercury as it runs.
 *
 * What it sheds behaves as mercury does in the mercury lab the user brought
 * (2026-11-18): small particles that push apart when crowded and pull
 * together within reach — surface tension — so a thread left behind the drop
 * pinches into beads by itself, beads that touch run together into balls,
 * and the balls keep their momentum, slow and come to lie. The pointer plays
 * with it: the drop shoves what it runs into and carries it along, and with
 * the button held it gathers the mercury round it into one ball.
 *
 * On the home, a few beads of the swirl (setWakeHosts, user 2026-11-18) leak
 * a little, one after another: a short run oozes off the back of a bead,
 * hangs off its edge on a neck and tears away, free to play with. Mercury
 * that runs into one of those beads catches on its edge and is dragged along
 * behind until it tears away. The beads themselves move as they always have.
 * Held over the open cube at the bottom of the home (setWakeSink, user
 * 2026-11-18), the drop runs off into it, a ball at a time, drawn into the
 * opening, for as long as the pointer stays there.
 * Over anything that takes a click — the header, the cases, a link, a
 * button, a frame of the swirl, whatever shows the pointing hand — and over
 * a block marked [data-no-wake] (the UI concepts and the open game), the drop
 * ebbs away, sheds nothing and no bead leaks (user, 2026-11-18 and
 * 2026-12-05). The balls already lying about stay to be played with, and thin
 * away only over a [data-no-wake] block. A picture that zooms keeps the drop,
 * and so does the open cube, which is poured into.
 * The balls the drop leaves last about three minutes and thin away slowly;
 * the drop rolls them on, and those that meet run together (user,
 * 2026-12-05).
 * It lies over the page on a canvas of its own that takes no clicks, and
 * sleeps once everything has settled.
 *
 * Since 2026-12-16 (user) it is lighter: a plain cursor with small drops
 * trailing it that melt away within a second, always on; where it keeps
 * away and what it does over the open cube are as before.
 *
 * attachPearlWake() → cleanup. Nothing on touch screens, under
 * prefers-reduced-motion, or without WebGL.
 */
import { createSheen } from './aiSheen.js';

// The spring the drop follows the pointer on: its pull, and how much of its
// speed it keeps each frame — a little under critical, so it just overshoots.
// A heavier one drew the wake back into the pointer (user, 2026-11-18).
const PULL = 0.16;
const KEEP = 0.68;
// How often a ball runs off into the open cube, in ms.
const POUR_MS = 55;
// How hard the drop flings and shoves the mercury: a third of what it was,
// so the mercury keeps close to the pointer's path (user, 2026-12-05).
const SCATTER = 0.35;
// A quick move throws a ball off now and then: how fast the drop must run,
// in px a frame, how often at most, in ms, and how many particles make the
// ball — few and full rather than a spray of beads (user, 2026-12-05).
const THROW_SPEED = 16;
const THROW_MS = 420;
const THROW_SIZE = 4;
// The light drops are not thrown off at all, and no drop of its own rides
// at the pointer.
const THROWS = false;
const DRAW_HEAD = false;
// Where the mercury keeps away: anything that takes a click, and the
// blocks that ask for it.
const QUIET = 'header, .ai-more--cases, a, button, [role="button"], input, select, textarea, label, summary, [data-no-wake]';
const CLEAR = '[data-no-wake]';

// The particles, after the mercury lab: they rest SPACE apart and pull on
// each other out to REACH, both as a share of the page's drop size. The
// forces are the lab's, which scale with the distances, so the liquid moves
// at the same pace at any size.
const SPACE = 0.4;
const REACH = 2.85;
const PUSH = 245;
const TENSION = 15;
// The XSPH-like viscosity that settles the balls without killing their run,
// and the drag on every particle, per second: heavier than the lab's, light
// enough that a ball rolls on a while (user, 2026-12-05).
const VISCOSITY = 0.012;
const DRAG = 1.4;
// A particle's soft spot, in gaps across its radius: the lab's 52px spot on
// its 13.6px gap.
const SPOT = 1.9;
const MAX_SPEED = 900;
const MAX_PARTICLES = 160;
const TICK = 1 / 60;
// How long a particle lasts, in ms, and how long it then takes to thin away.
// The drop's balls stay about three minutes, to be rolled about and run
// together, then thin away slowly (user, 2026-12-05); what leaks from a bead
// goes sooner.
// Now light drops that melt away within a second or so, behind a plain
// cursor: nothing builds up to chase about (user, 2026-12-16, after
// visitors found the heavy mercury multiplying as they tried to shoo it).
const LIFE_MS = 1600;
const LIFE_FADE_MS = 700;
const LEAK_LIFE_MS = 5200;
const FADE_MS = 500;
// The drop sheds a clump of SHED_SIZE particles, one ball, every this many
// particle gaps it runs: few balls, little mercury (user, 2026-12-05).
const SHED_EVERY = 3.5;
const SHED_SIZE = 3;
// With the button held, the pull on the mercury round the pointer, per
// second squared at the lab's size, and how far it reaches, in drop sizes.
const GATHER = 7600;
const GATHER_REACH = 4.5;

// The leaks: one bead at a time, LEAK_MS long, a particle every LEAK_EVERY_MS,
// and a pause between one bead's leak and the next.
const LEAK_MS = 1000;
const LEAK_EVERY_MS = 70;
const LEAK_PAUSE_MS = [1800, 3200];
// How long caught mercury hangs on a bead before it tears away, in ms; how
// many particles one bead holds, and how many beads hold at once.
const STICK_MS = [2200, 3400];
const STICK_PER_HOST = 4;
const STICK_HOSTS = 3;
// How soon a bead may catch again once its mercury has gone, in ms.
const STICK_REST = 1000;

// The beads the mercury may catch on and leak from, { id, x, y, radius, dx,
// dy } in the window's pixels, (dx, dy) the way each is moving, and when they
// were last placed: a swirl that has stopped drawing leaves them stale.
let hosts = [];
let hostsAt = 0;
// Wakes the wake when the swirl offers beads, so they leak with the mouse at rest.
let wakeUp = null;

export function setWakeHosts(list) {
  hosts = list;
  hostsAt = performance.now();
  if (list.length) {
    wakeUp?.();
  }
}

// Where the mercury may be poured: { area() → the box the pointer pours
// from, mouth() → { x, y, width } of the opening, land() for each ball that
// falls in }, in the window's pixels, or null.
let sink = null;

export function setWakeSink(next) {
  sink = next;
}

const between = ([low, high]) => low + Math.random() * (high - low);

const within = (box, x, y) =>
  Boolean(box) && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

// Whether the mercury keeps away from this point of the window: false, or
// 'still' (no new mercury), or 'clear' (and what lies about thins away).
function quietAt(x, y) {
  const spot = document.elementFromPoint(x, y);
  if (!spot) {
    return false;
  }
  if (spot.closest(CLEAR)) {
    return 'clear';
  }
  const cursor = getComputedStyle(spot).cursor;
  if (cursor === 'zoom-in') {
    return false;
  }
  return cursor === 'pointer' || spot.closest(QUIET) ? 'still' : false;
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
  // Drawn at full size on a finer mask, so its edge stays smooth. Rounded up
  // to a ball on top and with no wet haze round it: mercury wets nothing, so
  // it meets the page only along a sharp rim it rolls under (user, 2026-11-18).
  const sheen = createSheen(canvas, { level: 0.42, solid: 0.97, side: 1024, scale: 1, dome: 1, spill: 0 });
  if (!sheen) {
    canvas.remove();
    return () => {};
  }
  sheen.resize();

  // The soft spot every particle is drawn with, the lab's falloff.
  const spot = document.createElement('canvas');
  spot.width = 96;
  spot.height = 96;
  const spotContext = spot.getContext('2d');
  const falloff = spotContext.createRadialGradient(48, 48, 0, 48, 48, 48);
  falloff.addColorStop(0, 'rgba(255, 255, 255, 0.68)');
  falloff.addColorStop(0.35, 'rgba(255, 255, 255, 0.52)');
  falloff.addColorStop(0.7, 'rgba(255, 255, 255, 0.19)');
  falloff.addColorStop(1, 'rgba(255, 255, 255, 0)');
  spotContext.fillStyle = falloff;
  spotContext.fillRect(0, 0, 96, 96);

  const pointer = { x: 0, y: 0, down: false };
  const head = { x: 0, y: 0, vx: 0, vy: 0 };
  // The mercury, { x, y, vx, vy, born, life, stick }, velocities in px a
  // second; `stick` is { id, angle, until } while it hangs on a bead. And
  // the balls being poured into the open cube.
  const particles = [];
  const drops = [];
  // When each bead last let its mercury go, and the bead leaking now.
  const caught = new Map();
  let leak = null;
  let nextLeak = performance.now() + between(LEAK_PAUSE_MS);
  let lastLeaked = null;
  let started = false;
  let thrown = 0;
  let poured = 0;
  let shed = 0;
  // How lively the drop is: up at once with speed, ebbing away at rest.
  let energy = 0;
  let frame = 0;
  let last = 0;
  let spare = 0;

  // How much mercury the cursor leaves: a light sprinkle, always on (the
  // visitor's switch is gone, user 2026-12-16).
  const amount = () => 1;
  const size = () => Math.min(window.innerWidth, window.innerHeight) * 0.03;
  const fresh = (now) => now - hostsAt <= 250;

  // Lets a particle thin away from now on, over `fade` ms.
  function fadeOut(particle, now, fade) {
    const age = now - particle.born;
    if (particle.life - age > fade) {
      particle.life = age + fade;
      particle.fade = fade;
    }
  }

  function add(x, y, vx, vy, now, life = LIFE_MS) {
    if (particles.length >= MAX_PARTICLES * Math.max(1, amount())) {
      // Full: the oldest lying ball starts to thin away to make room.
      const oldest = particles.find((item) => item.life - (now - item.born) > 3000);
      if (oldest) {
        fadeOut(oldest, now, 3000);
      }
      return null;
    }
    const long = life === LIFE_MS;
    const particle = {
      x,
      y,
      vx,
      vy,
      born: now,
      life: life * (long ? 0.9 + Math.random() * 0.2 : 0.8 + Math.random() * 0.45),
      fade: long ? LIFE_FADE_MS : FADE_MS,
      stick: null,
    };
    particles.push(particle);
    return particle;
  }

  // A ball of `count` particles laid round a ring at their resting gap, so
  // they neither fly apart nor need pulling together.
  function ball(x, y, vx, vy, count, gap, now) {
    const turn = Math.random() * Math.PI * 2;
    const ring = gap / (2 * Math.sin(Math.PI / count));
    for (let index = 0; index < count; index += 1) {
      const angle = turn + (index / count) * Math.PI * 2;
      add(x + Math.cos(angle) * ring, y + Math.sin(angle) * ring, vx, vy, now);
    }
  }

  // Hangs a particle on a bead it has run into, if the bead has room.
  function catchOn(particle, now) {
    if (!fresh(now)) {
      return;
    }
    for (const host of hosts) {
      if (Math.hypot(particle.x - host.x, particle.y - host.y) > host.radius * 1.05) {
        continue;
      }
      const holding = particles.filter((other) => other.stick?.id === host.id).length;
      const held = new Set(particles.filter((other) => other.stick).map((other) => other.stick.id));
      if (
        holding >= STICK_PER_HOST ||
        (!held.has(host.id) && held.size >= STICK_HOSTS) ||
        now - (caught.get(host.id) ?? -Infinity) < STICK_REST
      ) {
        continue;
      }
      particle.stick = {
        id: host.id,
        angle: Math.atan2(particle.y - host.y, particle.x - host.x),
        until: now + between(STICK_MS),
      };
      return;
    }
  }

  // One bead at a time leaks a short run off its back, then the next.
  function leakFrom(now, gap) {
    if (!fresh(now) || !hosts.length) {
      leak = null;
      return;
    }
    if (!leak && now >= nextLeak) {
      const pick = hosts.filter((host) => host.id !== lastLeaked);
      const host = (pick.length ? pick : hosts)[Math.floor(Math.random() * (pick.length || hosts.length))];
      leak = { id: host.id, until: now + LEAK_MS, next: now };
      lastLeaked = host.id;
    }
    if (!leak) {
      return;
    }
    const host = hosts.find((item) => item.id === leak.id);
    if (!host || now > leak.until) {
      leak = null;
      nextLeak = now + between(LEAK_PAUSE_MS);
      return;
    }
    while (leak.next <= now) {
      leak.next += LEAK_EVERY_MS;
      const back = Math.atan2(-host.dy, -host.dx) + (Math.random() - 0.5) * 0.5;
      const particle = add(
        host.x + Math.cos(back) * host.radius * 0.9,
        host.y + Math.sin(back) * host.radius * 0.9,
        Math.cos(back) * gap * 3,
        Math.sin(back) * gap * 3,
        now,
        LEAK_LIFE_MS,
      );
      // It hangs on the edge a moment, so the run oozes off on a neck.
      if (particle) {
        particle.stick = { id: host.id, angle: back, until: now + 250 + Math.random() * 450 };
      }
    }
  }

  // The lab's forces between every pair within reach, then the pointer, the
  // beads and the step itself.
  function simulate(now, base) {
    const gap = base * SPACE;
    const reach = gap * REACH;
    const scale = gap / 13.6;
    const drag = Math.exp(-TICK * DRAG);
    const count = particles.length;
    for (const particle of particles) {
      particle.vx *= drag;
      particle.vy *= drag;
      particle.fx = 0;
      particle.fy = 0;
    }
    for (let i = 0; i < count; i += 1) {
      const a = particles[i];
      for (let k = i + 1; k < count; k += 1) {
        const b = particles[k];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= reach * reach) {
          continue;
        }
        const d = Math.sqrt(Math.max(d2, 0.02));
        const nx = dx / d;
        const ny = dy / d;
        let force;
        if (d < gap) {
          force = (gap - d) * PUSH;
        } else {
          // Negative: they pull together, fading out at the edge of reach.
          const t = (d - gap) / (reach - gap);
          force = -TENSION * (d - gap) * (1 - t) * (1 - t);
        }
        a.fx -= nx * force;
        a.fy -= ny * force;
        b.fx += nx * force;
        b.fy += ny * force;
        const weight = (1 - d / reach) * VISCOSITY;
        const dvx = (b.vx - a.vx) * weight;
        const dvy = (b.vy - a.vy) * weight;
        a.vx += dvx;
        a.vy += dvy;
        b.vx -= dvx;
        b.vy -= dvy;
      }
    }

    const headRadius = base * 0.62 * energy;
    const carry = base * 2.2;
    const gather = base * GATHER_REACH;
    const live = fresh(now);
    for (let index = count - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      const dx = particle.x - head.x;
      const dy = particle.y - head.y;
      const d = Math.hypot(dx, dy) || 1;
      if (pointer.down && d < gather) {
        // Gathered round the pointer, and kept for as long as it is held.
        const pull = GATHER * scale * (1 - d / gather) ** 1.5;
        particle.fx -= (dx / d) * pull;
        particle.fy -= (dy / d) * pull;
        particle.born = Math.max(particle.born, now - particle.life * 0.5);
      } else if (energy > 0.05 && d < carry && now - particle.born > 350) {
        // The drop carries along what lies in its way and shoves it aside;
        // not what it has just shed, so a fresh ball holds together.
        const along = (1 - d / carry) ** 2 * energy * 0.08;
        particle.vx += (head.vx * 60 - particle.vx) * along;
        particle.vy += (head.vy * 60 - particle.vy) * along;
        if (d < headRadius + gap * 0.4) {
          const into = (headRadius + gap * 0.4 - d) * 30 * SCATTER;
          particle.vx += (dx / d) * into;
          particle.vy += (dy / d) * into;
        }
      }

      const stick = particle.stick;
      const host = stick && live ? hosts.find((item) => item.id === stick.id) : null;
      if (stick && (!host || now > stick.until)) {
        caught.set(stick.id, now);
        particle.stick = null;
      } else if (host) {
        // It slides round to the bead's back as the bead runs on, and hangs
        // off its edge on a spring, dragging the rest along on a neck.
        const behind = Math.atan2(-host.dy, -host.dx);
        stick.angle += Math.atan2(Math.sin(behind - stick.angle), Math.cos(behind - stick.angle)) * 0.02;
        const anchorX = host.x + Math.cos(stick.angle) * host.radius * 0.95;
        const anchorY = host.y + Math.sin(stick.angle) * host.radius * 0.95;
        particle.vx = (particle.vx + (anchorX - particle.x) * 40 * TICK * 60) * 0.85;
        particle.vy = (particle.vy + (anchorY - particle.y) * 40 * TICK * 60) * 0.85;
      } else {
        catchOn(particle, now);
      }

      particle.vx += Math.max(-18000, Math.min(18000, particle.fx)) * TICK;
      particle.vy += Math.max(-18000, Math.min(18000, particle.fy)) * TICK;
      const speed = Math.hypot(particle.vx, particle.vy);
      if (speed > MAX_SPEED) {
        particle.vx *= MAX_SPEED / speed;
        particle.vy *= MAX_SPEED / speed;
      }
      particle.x += particle.vx * TICK;
      particle.y += particle.vy * TICK;
      const outside =
        particle.x < -base * 4 ||
        particle.y < -base * 4 ||
        particle.x > window.innerWidth + base * 4 ||
        particle.y > window.innerHeight + base * 4;
      if (outside || now - particle.born > particle.life) {
        particles.splice(index, 1);
      }
    }
  }

  function step(now, base) {
    head.vx = (head.vx + (pointer.x - head.x) * PULL) * KEEP;
    head.vy = (head.vy + (pointer.y - head.y) * PULL) * KEEP;
    head.x += head.vx;
    head.y += head.vy;
    let speed = Math.hypot(head.vx, head.vy);
    // Over the open cube it keeps flowing, even with the mouse at rest, and
    // a ball runs off it into the opening every so often.
    const much = amount();
    const pouring = much > 0.02 && started && within(sink?.area(), pointer.x, pointer.y);
    const quiet = much <= 0.02 ? 'clear' : !pouring && quietAt(pointer.x, pointer.y);
    energy = quiet ? energy * 0.85 : Math.max(energy * 0.93, Math.min(1, speed / 6));
    if (quiet) {
      // Nothing to shed or throw: the drop only fades where it is. Over a
      // [data-no-wake] block the mercury lying about thins away too.
      speed = 0;
      if (quiet === 'clear') {
        for (const particle of particles) {
          fadeOut(particle, now, FADE_MS);
        }
      }
    }
    const gap = base * SPACE;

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
        });
      }
    }

    // The running drop sheds mercury off its back as it goes: a thread the
    // particles then bead up by themselves.
    if (energy > 0.25 && speed > 1) {
      shed += speed;
      const dirX = head.vx / speed;
      const dirY = head.vy / speed;
      const every = (gap * SHED_EVERY) / Math.max(much, 0.05);
      while (shed > every) {
        shed -= every;
        const side = (Math.random() - 0.5) * gap * 0.6;
        const x = head.x - dirX * base * 0.45 * energy - dirY * side;
        const y = head.y - dirY * base * 0.45 * energy + dirX * side;
        ball(x, y, head.vx * 60 * 0.3 * SCATTER, head.vy * 60 * 0.3 * SCATTER, SHED_SIZE, gap, now);
      }
    } else {
      shed = 0;
    }
    // A quick move throws a ball off to one side, now and then: too heavy
    // to keep up, it parts from the rest.
    if (THROWS && speed > THROW_SPEED && now - thrown > THROW_MS / Math.max(much, 0.05)) {
      thrown = now;
      const side = Math.random() < 0.5 ? -1 : 1;
      const spread = 0.25 + Math.random() * 0.35;
      const vx = (head.vx * 0.55 - head.vy * spread * side * 0.5) * 60 * 0.6 * SCATTER;
      const vy = (head.vy * 0.55 + head.vx * spread * side * 0.5) * 60 * 0.6 * SCATTER;
      ball(head.x, head.y, vx, vy, THROW_SIZE, gap, now);
    }

    const mouth = sink?.mouth();
    for (let index = drops.length - 1; index >= 0; index -= 1) {
      const drop = drops[index];
      // A poured ball is drawn into the opening and gone once it is in.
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
    }

    if (!quiet) {
      leakFrom(now, gap);
    }
    return speed;
  }

  function draw(time) {
    const now = performance.now();
    const base = size();
    // The pointer's drop moves a frame at a time, the liquid in fixed ticks.
    spare = Math.min(spare + (last ? (time - last) / 1000 : TICK), TICK * 3);
    last = time;
    let speed = Math.hypot(head.vx, head.vy);
    while (spare >= TICK) {
      spare -= TICK;
      speed = step(now, base);
      simulate(now, base);
    }
    const width = window.innerWidth;
    const height = window.innerHeight;
    const mask = sheen.mask;
    sheen.begin(width, height);
    mask.fillStyle = '#ffffff';
    mask.globalAlpha = 1;

    // The mercury, as the lab draws it: a soft spot a particle, wider than
    // the gap between them, added up into one field whose level is the
    // surface — so the particles close by run together into round balls
    // rather than lying as a heap of discs. Each swells in as it appears and
    // thins away at the end of its life.
    const radius = base * SPACE * SPOT;
    mask.globalCompositeOperation = 'lighter';
    for (const particle of particles) {
      const age = now - particle.born;
      const full = Math.min(1, age / 120, (particle.life - age) / particle.fade);
      if (full <= 0) {
        continue;
      }
      const reach = radius * full;
      mask.drawImage(spot, particle.x - reach, particle.y - reach, reach * 2, reach * 2);
    }

    // No drop at the pointer any more: the cursor is the plain one, the
    // drops only trail behind it (user, 2026-12-16).
    if (DRAW_HEAD && energy > 0.02) {
      const stretch = Math.min(0.25, speed / 90);
      const angle = Math.atan2(head.vy, head.vx);
      mask.beginPath();
      mask.ellipse(head.x, head.y, base * 0.62 * energy * (1 + stretch), base * 0.62 * energy * (1 - stretch * 0.4), angle, 0, Math.PI * 2);
      mask.fill();
    }

    // The balls on their way into the open cube.
    for (const drop of drops) {
      mask.beginPath();
      mask.arc(drop.x, drop.y, base * 0.5 * drop.size, 0, Math.PI * 2);
      mask.fill();
    }

    mask.globalCompositeOperation = 'source-over';
    sheen.render(now / 1000);
    // Rest once the liquid has drained away and no bead is on offer to leak.
    if (energy < 0.02 && !particles.length && !drops.length && !fresh(now)) {
      energy = 0;
      sheen.begin(width, height);
      sheen.render(now / 1000);
      frame = 0;
      last = 0;
      return;
    }
    frame = requestAnimationFrame(draw);
  }

  function run() {
    if (!frame) {
      frame = requestAnimationFrame(draw);
    }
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
    run();
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button === 0) {
      pointer.down = true;
    }
  }

  function onPointerUp() {
    pointer.down = false;
  }

  function onResize() {
    sheen.resize();
  }

  wakeUp = run;
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('blur', onPointerUp);
  window.addEventListener('resize', onResize);
  return () => {
    wakeUp = null;
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('blur', onPointerUp);
    window.removeEventListener('resize', onResize);
    canvas.remove();
  };
}
