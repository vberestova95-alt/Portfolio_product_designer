/*
 * The AI landing's hero: frames of the AI projects leave the shape in the
 * middle along spiral arms, grow as they travel out and, near the edge of the
 * screen, smear into coloured comets. Each frame is a bead with one detail of
 * a case's interface under a fisheye lens — the cube in the middle made small:
 * a rounded square holding the photo inside a soft clear shell. One 2D canvas; the comets are drawn on a
 * small offscreen canvas and scaled up, which is what blurs them for free.
 *
 * The frames are the way into the cases. Pointing at one brings the swirl to rest,
 * dims the other projects' frames and reports the project (`onHover`); a click
 * opens it (`onSelect`). On touch a tap only picks the project (`onPick`), and
 * the page's button opens it. `getFocus` names the project the page is showing,
 * whose frames stay brighter than the rest.
 *
 * attachAiVortex(canvas, { frames, clear, avoid, getFocus, onHover, onPick,
 * onSelect, onSurge }) → cleanup. `onSurge`, if given, is called at the
 * height of every rush; `silk` draws the comets as soft gradient auras, on
 * `glow` (a canvas the page blurs) when given. `frames` are { src, crop, project }, `crop` being
 * [left, top, side] in the image's pixels (the middle square if left out). `clear` is the element
 * the arms start around (the shape), so they never cover it; frames fade out
 * as they pass over the `avoid` elements (the text in the middle).
 */

import { createBeadRenderer } from './aiBeads.js';

const ITEM_COUNT = 44;
const ARMS = 4;
// One trip from the centre to the edge, in seconds.
const TRIP = 15;
// How far an item turns on its way out, in radians.
const TWIST = 2.6;
// The comets' offscreen canvas is this many times smaller than the screen.
const TRAIL_SCALE = 6;
// The silk's sharp strands need a finer canvas than the blurred aura.
const SILK_SCALE = 2;
const COMET_COLORS = ['#1d3bff', '#ff6a1f', '#ffd21f', '#ff2a8a', '#22d3ff', '#7a2bff'];
/*
 * With `silk` (the AI subdomain) the comets are ribbons in holographic
 * pastels, crisp just behind the bead and dissolving into a blurred aura
 * (the `glow` canvas) towards the tail: mint into teal and aqua, lavender
 * into indigo, pink through lilac into sky, peach into pink and periwinkle.
 * Each runs from its palest at the tail to its deepest by the bead. Over the
 * aura the ribbon is satin (user, 2026-11-14): a few thin strands side by
 * side, folding over one another as they flow, each with a white sheen on
 * its edge, and the next ribbon's tint among them for the play of colour.
 */
const RIBBONS = [
  ['#e4fff6', '#a8f0d8', '#5fe0cc', '#16c6dc', '#7fe6ff'],
  ['#ecebff', '#c4bcff', '#9484ff', '#5634ee', '#a99cff'],
  ['#ffe6f6', '#ffb4e2', '#d0b4ff', '#86c8ff', '#8ef2ff'],
  ['#fff1d6', '#ffc9b4', '#ff9fd2', '#a99cff', '#8cc8ff'],
];
// How fast the swirl turns while a frame is pointed at, as a share of normal:
// it comes to rest, so the frame stays under the pointer to be clicked.
const HOVER_PACE = 0;
// A lit frame stays lit while the pointer is within this much of its size.
const HOLD_SCALE = 1.3;
// The swirl's rush: how often it comes, in seconds, how long it lasts and how
// many times faster than usual it runs at its peak.
const SURGE_EVERY = 10;
const SURGE_LENGTH = 1.6;
const SURGE_BOOST = 5;

function easeOut(value) {
  return 1 - (1 - value) ** 2;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

// Each detail is drawn once into tiles this many pixels across.
const TILE = 240;
// How much the lens swells the middle of a detail: 0 is flat glass.
const LENS = 0.55;

/*
 * A bead is the cube in the middle made small: a soft, very round clear shell
 * (`outer`, the superellipse's power) with a firmer rounded square inside
 * (`inner`) that holds the photo, takes `size` of the shell and turns up to
 * `turn` radians either way. Both outlines ripple by up to `wobble` of their
 * size, as the cube's surfaces do, so the photo reads as liquid held in glass.
 */
const LOOK = { outer: 3, inner: 5, size: 0.86, turn: 0.07, wobble: 0.035 };

// The middle square of a screenshot, for a frame given without a crop.
function middleSquare(image) {
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  return [(image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side];
}

// How far a point is from the middle, 1 on the outline of power `power`.
function reach(u, v, power) {
  return (Math.abs(u) ** power + Math.abs(v) ** power) ** (1 / power);
}

// The outline of power `power` around (0, 0) as the current path, rippling
// by `wobble` of its size; `phase` moves the ripple along.
function outline(context, radius, power, wobble = 0, phase = 0) {
  context.beginPath();
  for (let step = 0; step < 72; step += 1) {
    const angle = (step / 72) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const swell =
      radius * (1 + wobble * Math.sin(angle * 3 + phase) * Math.sin(angle * 2 - phase * 0.7));
    const x = Math.sign(cos) * Math.abs(cos) ** (2 / power) * swell;
    const y = Math.sign(sin) * Math.abs(sin) ** (2 / power) * swell;
    if (step) {
      context.lineTo(x, y);
    } else {
      context.moveTo(x, y);
    }
  }
  context.closePath();
}

/*
 * A detail as two tiles in the inner shape's own frame. `content`: the crop
 * seen through a fisheye lens, its middle swollen and its edges bent round,
 * filling the tile so it can move. `face`: laid over the content, a milk
 * thickening towards the outline, light across it and a cyan-to-violet play
 * near its edge. The glass shell is drawn live, so it can ripple.
 */
function toLensTiles(image, crop) {
  const [left, top, side] = crop ?? middleSquare(image);
  const content = document.createElement('canvas');
  content.width = TILE;
  content.height = TILE;
  const contentContext = content.getContext('2d', { willReadFrequently: true });
  contentContext.fillStyle = '#ffffff';
  contentContext.fillRect(0, 0, TILE, TILE);
  contentContext.drawImage(image, left, top, side, side, 0, 0, TILE, TILE);
  const flat = contentContext.getImageData(0, 0, TILE, TILE).data;
  const lensed = contentContext.createImageData(TILE, TILE);
  const face = document.createElement('canvas');
  face.width = TILE;
  face.height = TILE;
  const faceContext = face.getContext('2d');
  const faceData = faceContext.createImageData(TILE, TILE);
  const half = TILE / 2;
  const last = TILE - 1;

  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      const u = (x + 0.5 - half) / half;
      const v = (y + 0.5 - half) / half;
      const out = (y * TILE + x) * 4;

      // Content and face: (u, v) across the inner shape.
      const r = reach(u, v, LOOK.inner);
      const bend = 1 - LENS + LENS * r * r;
      const sx = Math.min(last, Math.max(0, half + u * bend * half - 0.5));
      const sy = Math.min(last, Math.max(0, half + v * bend * half - 0.5));
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(last, x0 + 1);
      const y1 = Math.min(last, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;
      for (let channel = 0; channel < 3; channel += 1) {
        const top0 = flat[(y0 * TILE + x0) * 4 + channel];
        const top1 = flat[(y0 * TILE + x1) * 4 + channel];
        const bottom0 = flat[(y1 * TILE + x0) * 4 + channel];
        const bottom1 = flat[(y1 * TILE + x1) * 4 + channel];
        lensed.data[out + channel] =
          (top0 * (1 - fx) + top1 * fx) * (1 - fy) + (bottom0 * (1 - fx) + bottom1 * fx) * fy;
      }
      lensed.data[out + 3] = 255;

      if (r <= 1) {
        // The face keeps `keep` of the photo and adds `added`, written as one
        // colour at one opacity.
        const milk = 0.03 + 0.3 * r ** 10;
        const slant = (u + v) / 2;
        const shade = 1 - Math.max(0, slant) * 0.18;
        const lift = Math.max(0, -slant) * 0.1;
        const play = 0.22 * r ** 5;
        const hue = Math.atan2(v, u);
        const keep = shade * (1 - lift) * (1 - milk) * (1 - play);
        const alpha = 1 - keep;
        for (let channel = 0; channel < 3; channel += 1) {
          const tint = 200 + 55 * Math.cos(hue + channel * 2.1);
          const added = (tint * play * shade * (1 - lift) + 255 * lift) * (1 - milk) + 255 * milk;
          faceData.data[out + channel] = alpha > 0 ? added / alpha : 0;
        }
        faceData.data[out + 3] = alpha * 255;
      }
    }
  }
  contentContext.putImageData(lensed, 0, 0);
  faceContext.putImageData(faceData, 0, 0);
  return { content, face };
}

export function attachAiVortex(
  canvas,
  {
    frames = [],
    clear = null,
    avoid = [],
    getFocus = () => null,
    onHover = () => {},
    onPick = () => {},
    onSelect = () => {},
    onSurge = null,
    silk = false,
    glow = null,
  } = {},
) {
  if (!canvas) {
    return () => {};
  }

  const context = canvas.getContext('2d');
  // On the subdomain the comets go on a canvas of the page's own, which CSS
  // blurs into an aura; otherwise onto an offscreen one laid under the beads.
  const trail = document.createElement('canvas');
  const trailContext = trail.getContext('2d');
  const glowContext = silk && glow ? glow.getContext('2d') : null;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The beads as little 3D cubes; without WebGL they stay flat, drawn in 2D.
  const beadRenderer = createBeadRenderer({ frosted: silk });
  const trailScale = silk ? SILK_SCALE : TRAIL_SCALE;

  let tiles = [];
  let drawn = [];
  let width = 0;
  let height = 0;
  let ratio = 1;
  let frame = 0;
  let visible = true;
  let last = performance.now();
  let clock = 0;
  let breath = 0;
  let seconds = 0;
  let surges = 0;
  // How far into a rush the swirl is: 0 calm, 1 at its peak.
  let rush = 0;
  let pace = 1;
  let hovered = null;
  let pointerType = 'mouse';
  // Where the mouse is over the canvas, or null when it is elsewhere.
  let mouseAt = null;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  const items = Array.from({ length: ITEM_COUNT }, (_, index) => ({
    arm: index % ARMS,
    // Spread along the arm so the screen is full from the first frame.
    phase: (index * 0.618) % 1,
    tile: index,
    comet: COMET_COLORS[index % COMET_COLORS.length],
    ribbon: RIBBONS[index % RIBBONS.length],
    // A little scatter, so the arms read as a swirl and not as four lines.
    jitter: ((index * 37) % 11) / 11 - 0.5,
    speed: 0.85 + ((index * 13) % 7) / 20,
    // Where each photo is in its slow breath, so they do not pulse together.
    spin: ((index * 17) % 10) * 0.63,
  }));

  function resize() {
    const rect = canvas.getBoundingClientRect();
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    trail.width = Math.max(1, Math.round(width / trailScale));
    trail.height = Math.max(1, Math.round(height / trailScale));
    if (glowContext) {
      glow.width = Math.max(1, Math.round(width / TRAIL_SCALE));
      glow.height = Math.max(1, Math.round(height / TRAIL_SCALE));
    }
    beadRenderer?.resize(canvas.width, canvas.height);
  }

  // Measured every frame: the text in the middle changes height as it changes.
  function measureZones() {
    const origin = canvas.getBoundingClientRect();
    return avoid.filter(Boolean).map((element) => {
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left - origin.left,
        top: rect.top - origin.top,
        right: rect.right - origin.left,
        bottom: rect.bottom - origin.top,
      };
    });
  }

  // 1 away from the text, 0 on it, with a soft edge `size` wide around it.
  function openness(zones, x, y, size) {
    let open = 1;
    for (const zone of zones) {
      const dx = Math.max(zone.left - x, 0, x - zone.right);
      const dy = Math.max(zone.top - y, 0, y - zone.bottom);
      open = Math.min(open, Math.min(1, Math.hypot(dx, dy) / (size * 2.2)));
    }
    return open;
  }

  function clearRadius() {
    if (!clear) {
      return Math.min(width, height) * 0.16;
    }
    const rect = clear.getBoundingClientRect();
    return Math.min(rect.width, rect.height) * 0.36;
  }

  // Where an item is at `phase` (0 at the shape, 1 past the screen's corner).
  function place(item, phase, inner, outer, cx, cy) {
    const along = easeOut(phase);
    const radius = inner + (outer - inner) * (phase ** 1.25) + item.jitter * 26 * phase;
    const angle =
      (item.arm / ARMS) * Math.PI * 2 + along * TWIST + clock * 0.06 + item.jitter * 0.35;
    return {
      x: cx + Math.cos(angle) * radius,
      // Slightly flattened, as if the swirl is seen a little from above.
      y: cy + Math.sin(angle) * radius * 0.86,
      angle,
    };
  }

  function draw() {
    const cx = width / 2 + pointer.x * 18;
    const cy = height / 2 + pointer.y * 12;
    const inner = clearRadius();
    const outer = Math.hypot(width, height) * 0.62;
    const base = Math.min(width, height);
    const zones = measureZones();
    const focus = hovered ?? getFocus();
    // Pointing at a frame dims the rest far more than the page's slow cycle does.
    const dim = hovered === null ? 0.8 : 0.2;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    trailContext.setTransform(1, 0, 0, 1, 0, 0);
    trailContext.clearRect(0, 0, trail.width, trail.height);
    trailContext.setTransform(1 / trailScale, 0, 0, 1 / trailScale, 0, 0);
    trailContext.lineCap = 'round';
    if (glowContext) {
      glowContext.setTransform(1, 0, 0, 1, 0, 0);
      glowContext.clearRect(0, 0, glow.width, glow.height);
      glowContext.setTransform(1 / TRAIL_SCALE, 0, 0, 1 / TRAIL_SCALE, 0, 0);
      glowContext.lineCap = 'round';
      glowContext.lineJoin = 'round';
    }
    drawn = [];
    const beads = [];

    // Far ones first, so the ones that have come closer lie on top.
    const ordered = items
      .map((item) => ({ item, phase: (item.phase + (clock * item.speed) / TRIP) % 1 }))
      .sort((a, b) => a.phase - b.phase);

    for (const { item, phase } of ordered) {
      const point = place(item, phase, inner, outer, cx, cy);
      const tile = tiles.length ? tiles[item.tile % tiles.length] : null;
      const lit = !tile || focus === null || tile.project === focus;
      const size = base * (0.024 + phase * 0.088) * (lit && focus !== null ? 1.06 : 1);
      const fadeIn = Math.min(1, phase / 0.08);

      // Past ~70% of the trip an item starts to leave a comet behind it.
      // It follows the item's own curve: a wide aura along all of it on the
      // blurred glow, and over it, on the sharp layer, satin strands that
      // are crisp behind the bead and thin out towards the tail.
      if (silk && phase > 0.66) {
        const heat = Math.min(1, (phase - 0.66) / 0.22);
        const path = [];
        for (let step = 0; step <= 12; step += 1) {
          path.push(place(item, Math.max(0, phase - 0.22 * (1 - step / 12)), inner, outer, cx, cy));
        }
        const tail = path[0];
        const [palest, pale, mid, deep, head] = item.ribbon;
        const fade = Math.min(1, heat * 1.4) * (lit ? 1 : dim);
        const stroke = (target, gradient, width, strength) => {
          target.strokeStyle = gradient;
          target.lineJoin = 'round';
          target.globalAlpha = fade * strength;
          target.lineWidth = width;
          target.beginPath();
          target.moveTo(tail.x, tail.y);
          path.slice(1).forEach((at) => target.lineTo(at.x, at.y));
          target.stroke();
        };

        const auraOn = glowContext ?? trailContext;
        const aura = auraOn.createLinearGradient(tail.x, tail.y, point.x, point.y);
        aura.addColorStop(0, `${palest}00`);
        aura.addColorStop(0.25, palest);
        aura.addColorStop(0.5, pale);
        aura.addColorStop(0.75, mid);
        aura.addColorStop(0.95, deep);
        aura.addColorStop(1, `${head}00`);
        stroke(auraOn, aura, size * (5 + heat * 3), 0.7);

        // The satin: each strand is a filled ribbon round the path, offset
        // along its normal and swaying with time, widest near the bead.
        const strands = [pale, mid, RIBBONS[(item.tile + 1) % RIBBONS.length][2], deep];
        const normals = path.map((at, index) => {
          const before = path[Math.max(0, index - 1)];
          const after = path[Math.min(path.length - 1, index + 1)];
          const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
          return { x: -(after.y - before.y) / length, y: (after.x - before.x) / length };
        });
        const spread = size * (0.9 + heat * 0.8);
        strands.forEach((color, strand) => {
          const edge = (side) =>
            path.map((at, index) => {
              const along = index / (path.length - 1);
              const sway = Math.sin(clock * 1.1 + item.spin + strand * 1.9 + along * 3.4);
              const offset = ((strand - 1.5) * 0.5 + sway * 0.45) * spread * along;
              const half = spread * 0.42 * along ** 1.3;
              const reach = offset + side * half;
              return { x: at.x + normals[index].x * reach, y: at.y + normals[index].y * reach };
            });
          const left = edge(-1);
          const right = edge(1);
          const fill = trailContext.createLinearGradient(tail.x, tail.y, point.x, point.y);
          fill.addColorStop(0, `${color}00`);
          fill.addColorStop(0.4, `${color}66`);
          fill.addColorStop(0.85, `${color}e6`);
          fill.addColorStop(1, `${head}00`);
          trailContext.globalAlpha = fade * 0.8;
          trailContext.fillStyle = fill;
          trailContext.beginPath();
          left.forEach((at, index) =>
            index ? trailContext.lineTo(at.x, at.y) : trailContext.moveTo(at.x, at.y),
          );
          right.reverse().forEach((at) => trailContext.lineTo(at.x, at.y));
          trailContext.closePath();
          trailContext.fill();

          // The sheen: a hairline of white along the strand's lit edge.
          const sheen = trailContext.createLinearGradient(tail.x, tail.y, point.x, point.y);
          sheen.addColorStop(0, '#ffffff00');
          sheen.addColorStop(0.55, '#ffffff99');
          sheen.addColorStop(0.9, '#ffffffee');
          sheen.addColorStop(1, '#ffffff00');
          trailContext.globalAlpha = fade * 0.9;
          trailContext.strokeStyle = sheen;
          trailContext.lineJoin = 'round';
          trailContext.lineWidth = Math.max(1.5, size * 0.07);
          trailContext.beginPath();
          right.forEach((at, index) =>
            index ? trailContext.lineTo(at.x, at.y) : trailContext.moveTo(at.x, at.y),
          );
          trailContext.stroke();
        });
        trailContext.globalAlpha = 1;
        if (glowContext) {
          glowContext.globalAlpha = 1;
        }
      } else if (!silk && phase > 0.68) {
        const tail = place(item, Math.max(0, phase - 0.16), inner, outer, cx, cy);
        const heat = Math.min(1, (phase - 0.68) / 0.22);
        const gradient = trailContext.createLinearGradient(tail.x, tail.y, point.x, point.y);
        gradient.addColorStop(0, `${item.comet}00`);
        gradient.addColorStop(0.45, `${item.comet}ee`);
        gradient.addColorStop(0.85, item.comet);
        gradient.addColorStop(1, '#fff3c4');
        trailContext.globalAlpha = Math.min(1, heat * 1.4) * (lit ? 1 : dim);
        trailContext.strokeStyle = gradient;
        trailContext.lineWidth = size * (1.2 + heat);
        trailContext.beginPath();
        trailContext.moveTo(tail.x, tail.y);
        trailContext.lineTo(point.x, point.y);
        trailContext.stroke();
      }

      // Once it is a comet, the frame itself dissolves into it.
      const solid = phase > 0.8 ? Math.max(0, 1 - (phase - 0.8) / 0.14) : 1;
      const alpha = fadeIn * solid * openness(zones, point.x, point.y, size) * (lit ? 1 : dim);
      if (alpha <= 0.01) {
        continue;
      }

      // A bead: a thin rippling glass shell, and inside it the photo as a
      // liquid that fills its shape and presses at the walls — squeezed one
      // way, then the other, its shape turning a little as it rocks.
      const radius = size * 0.85;
      const beat = breath + item.spin;
      const core = radius * LOOK.size;
      const squeeze = 0.07 * (1 + rush * 0.6) * Math.sin(beat * 0.9);
      const zoom = TILE * (0.9 + 0.04 * Math.sin(beat * 0.6));
      const driftX = Math.cos(beat * 0.5) * TILE * 0.012;
      const driftY = Math.sin(beat * 0.5) * TILE * 0.012;

      // With WebGL the bead is a little cube like the one in the middle, drawn below.
      if (beadRenderer && tile) {
        beads.push({
          x: point.x * ratio,
          y: point.y * ratio,
          radius: radius * ratio * 1.08,
          alpha,
          detail: tile.detail,
          beat,
          spin: item.spin,
        });
        if (alpha > 0.35) {
          drawn.push({ x: point.x, y: point.y, radius, project: tile.project });
        }
        continue;
      }

      context.save();
      context.globalAlpha = alpha;
      context.translate(point.x, point.y);

      context.save();
      outline(context, radius, LOOK.outer, LOOK.wobble, beat * 1.1);
      context.shadowColor = 'rgba(13, 17, 23, 0.12)';
      context.shadowBlur = size * 0.35;
      context.shadowOffsetY = size * 0.12;
      context.fillStyle = 'rgba(246, 249, 255, 0.4)';
      context.fill();
      context.restore();

      if (tile) {
        context.save();
        context.rotate(Math.sin(beat * 0.45) * LOOK.turn * (1 + rush * 2.5));
        outline(context, core, LOOK.inner, LOOK.wobble * 1.4, -beat * 1.3);
        context.clip();
        // Always a little larger than its shape, so it never comes loose from the walls.
        const across = core * 2 * (1.08 + squeeze);
        const down = core * 2 * (1.08 - squeeze);
        context.drawImage(
          tile.content,
          (TILE - zoom) / 2 + driftX,
          (TILE - zoom) / 2 + driftY,
          zoom,
          zoom,
          -across / 2,
          -down / 2,
          across,
          down,
        );
        context.drawImage(tile.face, -core * 1.04, -core * 1.04, core * 2.08, core * 2.08);
        // The milk where the liquid meets the glass.
        context.lineWidth = core * 0.12;
        context.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        context.stroke();
        context.restore();
      }

      // The shell's bright rim and its glint, over everything.
      outline(context, radius, LOOK.outer, LOOK.wobble, beat * 1.1);
      context.lineWidth = Math.max(1, radius * 0.035);
      context.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      context.stroke();
      const glint = context.createRadialGradient(
        -radius * 0.42,
        -radius * 0.5,
        0,
        -radius * 0.42,
        -radius * 0.5,
        radius * 0.38,
      );
      glint.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
      context.fillStyle = glint;
      context.fillRect(-radius, -radius, radius, radius);
      context.restore();

      if (tile && alpha > 0.35) {
        drawn.push({ x: point.x, y: point.y, radius, project: tile.project });
      }
    }

    if (beadRenderer) {
      beadRenderer.draw(beads);
      context.drawImage(beadRenderer.canvas, 0, 0, width, height);
    }

    trailContext.globalAlpha = 1;
    context.save();
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.globalCompositeOperation = 'destination-over';
    context.imageSmoothingQuality = 'high';
    context.drawImage(trail, 0, 0, width, height);
    context.restore();
  }

  function covers(frameAt, x, y, scale) {
    const u = (x - frameAt.x) / frameAt.radius;
    const v = (y - frameAt.y) / frameAt.radius;
    return reach(u, v, LOOK.outer) <= scale;
  }

  // The project of the frame under a point, the frame on top winning. The lit
  // project keeps the point while it is still close to one of its frames, so
  // the light does not flicker off a frame that is easing to a stop.
  function hit(x, y) {
    if (
      hovered !== null &&
      drawn.some((frameAt) => frameAt.project === hovered && covers(frameAt, x, y, HOLD_SCALE))
    ) {
      return hovered;
    }
    for (let index = drawn.length - 1; index >= 0; index -= 1) {
      if (covers(drawn[index], x, y, 1)) {
        return drawn[index].project;
      }
    }
    return null;
  }

  function setHovered(project) {
    if (project === hovered) {
      return;
    }
    hovered = project;
    canvas.style.cursor = project === null ? '' : 'pointer';
    onHover(project);
    if (reduceMotion) {
      draw();
    }
  }

  function tick(now) {
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Stops quickly under the pointer, picks up again slowly once it leaves.
    pace += hovered === null ? (1 - pace) * 0.04 : (HOVER_PACE - pace) * 0.25;
    // Every SURGE_EVERY seconds the swirl rushes forward a few steps, then settles.
    seconds += delta;
    const sinceSurge = seconds % SURGE_EVERY;
    // At the height of each rush the page may move on to the next case.
    const surgeCount = Math.floor((seconds - SURGE_LENGTH / 2) / SURGE_EVERY);
    if (onSurge && surgeCount > surges) {
      surges = surgeCount;
      onSurge();
    }
    const surge =
      sinceSurge < SURGE_LENGTH ? Math.sin((Math.PI * sinceSurge) / SURGE_LENGTH) ** 2 * SURGE_BOOST : 0;
    clock += delta * pace * (1 + surge);
    // The photos breathe on even while the swirl rests under the pointer, and
    // a rush shakes them up too: they rock faster and further, then calm down.
    rush = surge / SURGE_BOOST;
    breath += delta * (1 + surge * 0.6);
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;
    draw();
    // Frames move under a still mouse too, so what it points at is checked each frame.
    if (mouseAt) {
      setHovered(hit(mouseAt.x, mouseAt.y));
    }
    frame = visible && !document.hidden ? requestAnimationFrame(tick) : 0;
  }

  function start() {
    if (reduceMotion || frame || !visible || document.hidden) {
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function local(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function onWindowPointerMove(event) {
    pointer.tx = event.clientX / window.innerWidth - 0.5;
    pointer.ty = event.clientY / window.innerHeight - 0.5;
  }

  function onCanvasPointerMove(event) {
    pointerType = event.pointerType;
    if (pointerType !== 'mouse') {
      return;
    }
    mouseAt = local(event);
    setHovered(hit(mouseAt.x, mouseAt.y));
  }

  function onCanvasPointerDown(event) {
    pointerType = event.pointerType;
  }

  function onCanvasLeave() {
    mouseAt = null;
    setHovered(null);
  }

  function onCanvasClick(event) {
    const { x, y } = local(event);
    // A mouse opens what it has lit up; a finger, what it lands on.
    const project = pointerType === 'mouse' && hovered !== null ? hovered : hit(x, y);
    if (project === null) {
      return;
    }
    if (pointerType === 'mouse') {
      onSelect(project);
    } else {
      onPick(project);
    }
  }

  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      start();
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      start();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  });

  const resizeObserver = new ResizeObserver(() => {
    resize();
    draw();
  });

  resize();
  // Seen mid-flight even before the first animation frame or with motion off.
  clock = 4;
  draw();
  observer.observe(canvas);
  resizeObserver.observe(canvas);
  window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
  canvas.addEventListener('pointermove', onCanvasPointerMove);
  canvas.addEventListener('pointerdown', onCanvasPointerDown);
  canvas.addEventListener('pointerleave', onCanvasLeave);
  canvas.addEventListener('click', onCanvasClick);
  document.addEventListener('visibilitychange', onVisibility);

  let cancelled = false;
  // Several details share a screenshot, so each one is loaded once.
  const sources = [...new Set(frames.map((entry) => entry.src))];
  Promise.all(sources.map(loadImage)).then((loaded) => {
    if (cancelled) {
      return;
    }
    const images = new Map(sources.map((src, index) => [src, loaded[index]]));
    const shown = frames.filter((entry) => images.get(entry.src));
    if (beadRenderer) {
      beadRenderer.setDetails(
        shown.map((entry) => ({ image: images.get(entry.src), crop: entry.crop, net: entry.net })),
      );
      tiles = shown.map((entry, detail) => ({ detail, project: entry.project }));
    } else {
      tiles = shown.map((entry) => ({
        ...toLensTiles(images.get(entry.src), entry.crop),
        project: entry.project,
      }));
    }
    draw();
    start();
  });

  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    resizeObserver.disconnect();
    window.removeEventListener('pointermove', onWindowPointerMove);
    canvas.removeEventListener('pointermove', onCanvasPointerMove);
    canvas.removeEventListener('pointerdown', onCanvasPointerDown);
    canvas.removeEventListener('pointerleave', onCanvasLeave);
    canvas.removeEventListener('click', onCanvasClick);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
