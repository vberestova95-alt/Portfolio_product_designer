/*
 * The UI concepts on the AI home: an endless field of whole Dribbble shots,
 * each a softly rounded 4:3 card large enough to read, laid on a flat plane
 * tipped back like a runway and drifting up it, a little sideways — near
 * cards large at the bottom, far ones smaller towards the top. A flat plane
 * keeps every shot a true rectangle, only foreshortened (user, 2026-11-14:
 * the ball before it bent the shots out of shape).
 *
 * attachShotField(canvas, { photos }) → cleanup. One 2D canvas; each card is
 * drawn once and then laid down with the plane's perspective at its place.
 * Still under prefers-reduced-motion; asleep while off screen.
 */

// The grid's step across, as a share of the screen, and the card's width in
// it; rows are the card's height plus the same gap.
const CELL = 0.48;
const TILE = 0.86;
const ASPECT = 3 / 4;
// The grid leans this far, in radians, and drifts this many cells a second.
const LEAN = -0.2;
const DRIFT = { x: 0.05, y: -0.16 };
// How far the plane is tipped back, in radians, and how far off the eye is,
// as a multiple of the screen's longer side.
const TIP = 0.62;
const EYE = 1.5;
// How round the cards are, as a share of their width.
const CORNER = 0.05;
const SPRITE = 560;

function loadImage(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

// A whole shot as a rounded card, drawn once so the field only lays it down.
function toSprite(image) {
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE;
  sprite.height = Math.round(SPRITE * ASPECT);
  const context = sprite.getContext('2d');
  context.beginPath();
  context.roundRect(0, 0, sprite.width, sprite.height, SPRITE * CORNER);
  context.clip();
  context.drawImage(image, 0, 0, sprite.width, sprite.height);
  return sprite;
}

// A cheap, steady shuffle, so a grid cell always shows the same shot.
function pick(column, row, count) {
  const value = Math.sin(column * 127.1 + row * 311.7) * 43758.5453;
  return Math.floor((value - Math.floor(value)) * count);
}

export function attachShotField(canvas, { photos = [] } = {}) {
  if (!canvas || !photos.length) {
    return () => {};
  }

  const context = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let sprites = [];
  let width = 0;
  let height = 0;
  let ratio = 1;
  let frame = 0;
  let visible = false;
  let loading = null;
  let last = performance.now();
  let travel = { x: 0, y: 0 };

  function resize() {
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
  }

  /*
   * The plane: a point of the flat field, measured from the middle, tipped
   * back by TIP and seen from EYE away — the higher it lies, the further off
   * and the smaller. `scale` is how near it is, 1 at the middle.
   */
  function onPlane(x, y, eye) {
    const away = -y * Math.sin(TIP);
    const scale = eye / (eye + away);
    return { x: x * scale, y: y * Math.cos(TIP) * scale, scale };
  }

  function draw() {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!sprites.length) {
      return;
    }

    // On a tall phone screen the shorter side alone would make the tiles tiny.
    const base = Math.max(Math.min(width, height), Math.max(width, height) * 0.62);
    const cell = base * CELL;
    const halfWide = (cell * TILE) / 2;
    const halfTall = halfWide * ASPECT;
    const rowStep = halfTall * 2 + cell * (1 - TILE);
    const eye = Math.max(width, height) * EYE;
    const cos = Math.cos(LEAN);
    const sin = Math.sin(LEAN);
    // The grid's own axes on screen, leaning.
    const along = { x: cos, y: sin };
    const across = { x: -sin, y: cos };
    const cx = width / 2 + pointer.x * 24;
    const cy = height / 2 + pointer.y * 16;
    const shiftX = travel.x - Math.floor(travel.x);
    const shiftY = travel.y - Math.floor(travel.y);
    // Far rows shrink, so the plane needs more of them above than below.
    const below = Math.ceil(height / rowStep) + 1;
    const above = Math.ceil((height * 3) / rowStep) + 2;
    const columns = Math.ceil((width * 2.2) / cell) + 2;

    for (let row = -above; row <= below; row += 1) {
      for (let column = -columns; column <= columns; column += 1) {
        // Where the tile sits on the flat field, leaning, relative to the middle.
        const u = (column + shiftX) * cell;
        const v = (row + shiftY) * rowStep;
        const fx = u * along.x + v * across.x;
        const fy = u * along.y + v * across.y;
        const centre = onPlane(fx, fy, eye);
        // Far off, the cards fade into the paper rather than end at a line.
        const fade = Math.min(1, (centre.scale - 0.32) / 0.22);
        const offside = Math.abs(centre.x) - halfWide * 2 > width / 2;
        if (fade <= 0 || offside || Math.abs(centre.y) > height) {
          continue;
        }
        // The card's own two half-axes, as the plane foreshortens them here.
        const right = onPlane(fx + along.x * halfWide, fy + along.y * halfWide, eye);
        const down = onPlane(fx + across.x * halfTall, fy + across.y * halfTall, eye);
        const sprite =
          sprites[pick(column - Math.floor(travel.x), row - Math.floor(travel.y), sprites.length)];
        context.globalAlpha = fade;
        context.setTransform(
          (right.x - centre.x) * ratio,
          (right.y - centre.y) * ratio,
          (down.x - centre.x) * ratio,
          (down.y - centre.y) * ratio,
          (cx + centre.x) * ratio,
          (cy + centre.y) * ratio,
        );
        context.drawImage(sprite, -1, -1, 2, 2);
      }
    }
    context.globalAlpha = 1;
  }

  function tick(now) {
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    travel = { x: travel.x + DRIFT.x * delta, y: travel.y + DRIFT.y * delta };
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    draw();
    frame = visible && !document.hidden && !reduceMotion ? requestAnimationFrame(tick) : 0;
  }

  function start() {
    if (frame || !visible || document.hidden) {
      return;
    }
    // The shots load only once the field first comes near the screen.
    loading ??= Promise.all(photos.map(loadImage)).then((images) => {
      sprites = images.filter(Boolean).map(toSprite);
      draw();
    });
    if (reduceMotion) {
      draw();
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.tx = (event.clientX - rect.left) / rect.width - 0.5;
    pointer.ty = (event.clientY - rect.top) / rect.height - 0.5;
  }

  function onVisibility() {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  }

  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        start();
      } else {
        stop();
      }
    },
    { rootMargin: '200px 0px' },
  );
  const resizeObserver = new ResizeObserver(() => {
    resize();
    draw();
  });

  resize();
  observer.observe(canvas);
  resizeObserver.observe(canvas);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    stop();
    observer.disconnect();
    resizeObserver.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
