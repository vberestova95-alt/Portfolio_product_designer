/*
 * The UI concepts on the AI home: an endless field of whole Dribbble shots,
 * each a softly rounded 4:3 card large enough to read, drifting up and a little sideways over a
 * bulge — big and upright in the middle, smaller and leaning away towards the
 * edges, as if laid over a ball — so the flat grid reads as space.
 *
 * attachShotField(canvas, { photos }) → cleanup. One 2D canvas; each tile is
 * drawn once into a rounded square and then laid down with the bulge's local
 * skew. Still under prefers-reduced-motion; asleep while off screen.
 */

// The grid's step across, as a share of the screen, and the card's width in
// it; rows are the card's height plus the same gap.
const CELL = 0.48;
const TILE = 0.86;
const ASPECT = 3 / 4;
// The grid leans this far, in radians, and drifts this many cells a second.
const LEAN = -0.2;
const DRIFT = { x: 0.05, y: -0.16 };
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
   * The bulge: a point of the flat field, measured from the middle, moves in
   * along its ray as though wrapped over a ball of radius `reach` — sin(r)/r.
   * Past a quarter turn it is round the back and not drawn.
   */
  function bulge(x, y, reach) {
    const r = Math.hypot(x, y) / reach;
    if (r < 1e-4) {
      return { x, y, depth: 1 };
    }
    const angle = Math.min(r, Math.PI / 2);
    const scale = Math.sin(angle) / r;
    return { x: x * scale, y: y * scale, depth: Math.cos(angle) };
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
    const reach = Math.max(width, height) * 0.46;
    const cos = Math.cos(LEAN);
    const sin = Math.sin(LEAN);
    // The grid's own axes on screen, leaning.
    const along = { x: cos, y: sin };
    const across = { x: -sin, y: cos };
    const cx = width / 2 + pointer.x * 24;
    const cy = height / 2 + pointer.y * 16;
    const shiftX = travel.x - Math.floor(travel.x);
    const shiftY = travel.y - Math.floor(travel.y);
    const span = Math.ceil((reach * 1.7) / rowStep) + 1;

    for (let row = -span; row <= span; row += 1) {
      for (let column = -span; column <= span; column += 1) {
        // Where the tile sits on the flat field, leaning, relative to the middle.
        const u = (column + shiftX) * cell;
        const v = (row + shiftY) * rowStep;
        const fx = u * along.x + v * across.x;
        const fy = u * along.y + v * across.y;
        const centre = bulge(fx, fy, reach);
        if (centre.depth <= 0.02) {
          continue;
        }
        // The tile's local skew: where its own two half-axes land on the bulge.
        const right = bulge(fx + along.x * halfWide, fy + along.y * halfWide, reach);
        const down = bulge(fx + across.x * halfTall, fy + across.y * halfTall, reach);
        const sprite =
          sprites[pick(column - Math.floor(travel.x), row - Math.floor(travel.y), sprites.length)];
        context.globalAlpha = Math.min(1, centre.depth * 3);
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
