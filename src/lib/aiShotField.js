/*
 * The UI concepts on the AI home: an endless field of whole Dribbble shots
 * drifting up and a little sideways over a ball — large in the middle,
 * smaller and turning away towards the edges, so the grid reads as space.
 * Each card is a squircle, between a square and a circle, and bends with
 * the ball as one smooth surface (a fine mesh in WebGL) rather than being
 * skewed whole, so no shot is pulled out of proportion (user, 2026-11-14).
 *
 * Without WebGL the cards lie on a flat plane tipped back like a runway,
 * which keeps them true rectangles with nothing but foreshortening.
 *
 * attachShotField(canvas, { photos, onPick }) → cleanup. Still under
 * prefers-reduced-motion; asleep while off screen. A click on a card calls
 * onPick(index into `photos`), and the pointer shows a hand over one (user,
 * 2026-12-16: a shot opens whole).
 */

// The grid's step across, as a share of the screen, and the card's width in
// it; rows are the card's height plus the same gap.
const CELL = 0.58;
const TILE = 0.84;
// The shot's share of its card; the rest is a margin in the shot's own colour.
// A dark shot whose edge is not one colour — a gradient or a glow running
// off it — meets that margin along a seam, so it fills its card instead
// (user, 2026-12-05). A light one keeps its margin: there a picture at the
// edge reads as a picture, and filling the card would crowd it. How far, on
// average over a side, the edge may stray from the margin colour, summed
// over r, g and b (0–765), and how light the edge must be on average to
// count as light (0–1).
const INSET = 0.74;
// A shot whose edge runs smooth — one colour, a gradient or a vignette, no
// picture — has its margin carried on from that edge, so the margin never
// meets the shot along a seam (user, 2026-12-16). How much, on average, one
// edge pixel may differ from the next, summed over r, g and b.
const SMOOTH_EDGE = 6;
// …and no step anywhere along it larger than this: a grey band meeting a
// light ground is two fills, not a gradient (user, 2026-12-16).
const EDGE_STEP = 24;
// A shot on nearly the page's own colour would melt into the page: its
// margin turns near white instead, and the shot sits on it as a rounded panel
// (user, 2026-12-16). How near counts, summed over r, g and b (0–765) — only
// a shot on all but the page's colour, not one a shade lighter.
const NEAR_PAGE = 12;
// How far towards white that margin goes.
const NEAR_LIFT = 0.7;
const PLAIN_EDGE = 30;
const LIGHT_EDGE = 0.5;
const ASPECT = 3 / 4;
// The grid leans this far, in radians, and drifts this many cells a second.
const LEAN = -0.2;
const DRIFT = { x: 0.05, y: -0.16 };
// The ball's radius, as a share of the screen's longer side.
const REACH = 0.68;
// The card's outline: |x|^p + |y|^p = 1 — 2 a circle, higher towards a square.
const SQUIRCLE = 5;
// Each card is bent through this many steps each way.
const MESH = 12;
// The flat fallback: how far its plane is tipped back, in radians, how far
// off the eye is, as a multiple of the longer side, and how round the cards are.
const TIP = 0.62;
const EYE = 1.5;
const CORNER = 0.05;
const SPRITE = 560;
// The WebGL cards' sheet: five across, six down, in a power-of-two square,
// large enough for a card's full size on a sharp screen where the GPU allows.
const SHEETS = [4096, 2048];
const SHEET_COLUMNS = 5;
const SHEET_ROWS = 6;
const GUTTER = 16;

const VERTEX = `
attribute vec2 corner;
uniform vec2 resolution;
uniform vec2 middle;
uniform vec2 place;
uniform vec2 along;
uniform vec2 across;
uniform vec2 extent;
uniform float reach;
varying vec2 local;
varying float depth;
void main() {
  // The card's point on the flat field, then wrapped over the ball: it moves
  // in along its ray by sin(r)/r, and past a quarter turn is round the back.
  vec2 p = place + along * corner.x * extent.x + across * corner.y * extent.y;
  float r = length(p) / reach;
  float angle = min(r, 1.5707963);
  float scale = r < 0.0001 ? 1.0 : sin(angle) / r;
  vec2 at = middle + p * scale;
  depth = cos(angle);
  local = corner;
  vec2 clip = at / resolution * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}
`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D sheet;
uniform vec4 cell;
uniform vec3 paper;
uniform float power;
uniform float inset;
uniform float smear;
varying vec2 local;
varying float depth;
void main() {
  vec2 a = abs(local);
  float shape = pow(a.x, power) + pow(a.y, power);
  float edge = 1.0 - smoothstep(0.94, 1.0, shape);
  // Towards the ball's rim the cards thin away into the paper.
  float alpha = edge * clamp((depth - 0.04) * 4.0, 0.0, 1.0);
  // The shot sits inside the card, its corners rounded, on its own colour.
  vec2 shot = local / inset;
  vec2 bend = max(abs(shot) - vec2(1.0 - 0.07), 0.0);
  float within = 1.0 - smoothstep(0.072, 0.075, length(bend));
  vec2 uv = clamp(shot * 0.5 + 0.5, 0.0, 1.0);
  vec3 picture = texture2D(sheet, cell.xy + uv * cell.zw).rgb;
  vec3 carried = texture2D(sheet, cell.xy + clamp(uv, 0.006, 0.994) * cell.zw).rgb;
  vec3 color = smear > 0.5 ? carried : mix(paper, picture, within);
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

function loadImage(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

// A whole shot as a rounded card, for the flat fallback.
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

// A shot's own background: the colour most of a thin frame round its edge
// is, read in coarse steps so a flat fill wins over the odd picture. 0–1.
function paperOf(context, x, y, width, height) {
  const band = 6;
  const counts = new Map();
  for (const [left, top, wide, tall] of [
    [x + 2, y + 2, width - 4, band],
    [x + 2, y + height - band - 2, width - 4, band],
    [x + 2, y + 2, band, height - 4],
    [x + width - band - 2, y + 2, band, height - 4],
  ]) {
    const data = context.getImageData(left, top, wide, tall).data;
    for (let index = 0; index < data.length; index += 4) {
      const key = (data[index] >> 3) * 1024 + (data[index + 1] >> 3) * 32 + (data[index + 2] >> 3);
      const entry = counts.get(key) ?? { count: 0, sums: [0, 0, 0] };
      entry.count += 1;
      entry.sums[0] += data[index];
      entry.sums[1] += data[index + 1];
      entry.sums[2] += data[index + 2];
      counts.set(key, entry);
    }
  }
  // Where a good share of the edge is light while the most common fill is
  // darker — a grey band over a light ground, say — the light ground is the
  // paper: the most common of the light fills (user, 2026-12-16).
  const colour = (entry) => entry.sums.map((sum) => sum / entry.count / 255);
  const lightness = (rgb) => (rgb[0] + rgb[1] + rgb[2]) / 3;
  const entries = [...counts.values()];
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  const most = entries.reduce((best, entry) => (entry.count > best.count ? entry : best));
  const light = entries.filter((entry) => lightness(colour(entry)) > 0.75);
  const lightShare = light.reduce((sum, entry) => sum + entry.count, 0) / total;
  if (lightShare > 0.3 && lightness(colour(most)) <= 0.75) {
    return colour(light.reduce((best, entry) => (entry.count > best.count ? entry : best)));
  }
  return colour(most);
}

// Whether a shot can sit on its margin colour (0–1): every side of its edge
// keeps to that colour, or the edge is light on the whole.
function sitsOnMargin(context, x, y, width, height, paper) {
  const band = 6;
  let plain = true;
  let light = 0;
  let count = 0;
  for (const [left, top, wide, tall] of [
    [x + 2, y + 2, width - 4, band],
    [x + 2, y + height - band - 2, width - 4, band],
    [x + 2, y + 2, band, height - 4],
    [x + width - band - 2, y + 2, band, height - 4],
  ]) {
    const data = context.getImageData(left, top, wide, tall).data;
    let off = 0;
    for (let index = 0; index < data.length; index += 4) {
      off +=
        Math.abs(data[index] - paper[0] * 255) +
        Math.abs(data[index + 1] - paper[1] * 255) +
        Math.abs(data[index + 2] - paper[2] * 255);
      light += data[index] + data[index + 1] + data[index + 2];
    }
    count += data.length / 4;
    plain = plain && off / (data.length / 4) < PLAIN_EDGE;
  }
  return plain || light / count / 765 > LIGHT_EDGE;
}

// Whether a shot's edge runs smooth all round: next to no change from one
// pixel to the next along each side (a flat fill, a gradient, a vignette).
function smoothEdge(context, x, y, width, height) {
  const band = 4;
  for (const [left, top, wide, tall, across] of [
    [x + 2, y + 2, width - 4, band, true],
    [x + 2, y + height - band - 2, width - 4, band, true],
    [x + 2, y + 2, band, height - 4, false],
    [x + width - band - 2, y + 2, band, height - 4, false],
  ]) {
    const data = context.getImageData(left, top, wide, tall).data;
    const step = across ? 4 : wide * 4;
    let change = 0;
    let count = 0;
    for (let index = 0; index + step < data.length; index += 4) {
      if (across && (index / 4) % wide === wide - 1) {
        continue;
      }
      const jump =
        Math.abs(data[index] - data[index + step]) +
        Math.abs(data[index + 1] - data[index + step + 1]) +
        Math.abs(data[index + 2] - data[index + step + 2]);
      if (jump > EDGE_STEP) {
        return false;
      }
      change += jump;
      count += 1;
    }
    if (change / count > SMOOTH_EDGE) {
      return false;
    }
  }
  return true;
}

// The page's colour behind the field (0–1): the first ancestor with a
// background of its own.
function pageColour(element) {
  for (let node = element; node; node = node.parentElement) {
    const match = getComputedStyle(node).backgroundColor.match(/[\d.]+/g);
    if (match && (match.length < 4 || Number(match[3]) > 0.5)) {
      return match.slice(0, 3).map((value) => Number(value) / 255);
    }
  }
  return [1, 1, 1];
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

/*
 * The WebGL side: one bent mesh, drawn once per card with the card's place
 * and its cell on a sheet holding every shot. Null when WebGL is missing.
 */
function createGlCards(canvas) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) {
    return null;
  }
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  if (!vertex || !fragment) {
    return null;
  }
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    return null;
  }
  gl.useProgram(program);

  const points = [];
  for (let row = 0; row <= MESH; row += 1) {
    for (let column = 0; column <= MESH; column += 1) {
      points.push((column / MESH) * 2 - 1, (row / MESH) * 2 - 1);
    }
  }
  const order = [];
  for (let row = 0; row < MESH; row += 1) {
    for (let column = 0; column < MESH; column += 1) {
      const at = row * (MESH + 1) + column;
      order.push(at, at + 1, at + MESH + 1, at + 1, at + MESH + 2, at + MESH + 1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(order), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const uniforms = Object.fromEntries(
    ['resolution', 'middle', 'place', 'along', 'across', 'extent', 'reach', 'cell', 'power', 'paper', 'inset', 'smear'].map(
      (name) => [name, gl.getUniformLocation(program, name)],
    ),
  );
  gl.uniform1f(uniforms.power, SQUIRCLE);
  const texture = gl.createTexture();
  const sheetSide = SHEETS.find((side) => side <= gl.getParameter(gl.MAX_TEXTURE_SIZE)) ?? 2048;
  let cells = [];
  const page = pageColour(canvas);

  return {
    get count() {
      return cells.length;
    },

    setShots(images) {
      const sheet = document.createElement('canvas');
      sheet.width = sheetSide;
      sheet.height = sheetSide;
      const context = sheet.getContext('2d', { willReadFrequently: true });
      const width = Math.floor(sheetSide / SHEET_COLUMNS);
      const height = Math.floor(sheetSide / SHEET_ROWS);
      cells = images.slice(0, SHEET_COLUMNS * SHEET_ROWS).map((image, index) => {
        const x = (index % SHEET_COLUMNS) * width;
        const y = Math.floor(index / SHEET_COLUMNS) * height;
        // The shot sits inside a gutter of its own background, so the softer
        // levels further off blend its edge with that colour, never a neighbour.
        const inner = [x + GUTTER, y + GUTTER, width - GUTTER * 2, height - GUTTER * 2];
        context.drawImage(image, ...inner);
        let paper = paperOf(context, ...inner);
        let smear = smoothEdge(context, ...inner);
        // A light paper always keeps its margin.
        const lightPaper = (paper[0] + paper[1] + paper[2]) / 3 > 0.75;
        let inset = smear || lightPaper || sitsOnMargin(context, ...inner, paper) ? INSET : 1;
        const near = paper.reduce((sum, value, at) => sum + Math.abs(value - page[at]) * 255, 0) < NEAR_PAGE;
        if (near) {
          paper = paper.map((value) => value + (1 - value) * NEAR_LIFT);
          smear = false;
          inset = INSET;
        }
        context.fillStyle = `rgb(${paper.map((value) => Math.round(value * 255)).join(' ')})`;
        context.fillRect(x, y, width, GUTTER);
        context.fillRect(x, y + height - GUTTER, width, GUTTER);
        context.fillRect(x, y, GUTTER, height);
        context.fillRect(x + width - GUTTER, y, GUTTER, height);
        return { box: inner.map((value) => value / sheetSide), paper, inset, smear };
      });
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    },

    // `cards` are { x, y, shot } on the flat field; the rest is in device pixels.
    draw({ cards, middle, along, across, half, reach }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!cells.length) {
        return;
      }
      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
      gl.uniform2f(uniforms.middle, middle.x, middle.y);
      gl.uniform2f(uniforms.along, along.x, along.y);
      gl.uniform2f(uniforms.across, across.x, across.y);
      gl.uniform2f(uniforms.extent, half.x, half.y);
      gl.uniform1f(uniforms.reach, reach);
      for (const card of cards) {
        const cell = cells[card.shot];
        gl.uniform2f(uniforms.place, card.x, card.y);
        gl.uniform4f(uniforms.cell, ...cell.box);
        gl.uniform3f(uniforms.paper, ...cell.paper);
        gl.uniform1f(uniforms.inset, cell.inset);
        gl.uniform1f(uniforms.smear, cell.smear ? 1 : 0);
        gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
      }
    },
  };
}

export function attachShotField(canvas, { photos = [], onPick = null } = {}) {
  if (!canvas || !photos.length) {
    return () => {};
  }

  const glCards = createGlCards(canvas);
  const context = glCards ? null : canvas.getContext('2d');
  // A canvas that took WebGL but could not run it has no 2D left to fall back on.
  if (!glCards && !context) {
    return () => {};
  }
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
  // Which of `photos` each loaded shot is, and the ball as last drawn, in
  // CSS pixels, to find the card under the pointer.
  let shown = [];
  let drawn = null;

  function resize() {
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
  }

  // The grid's measures for the screen as it is now.
  function layout() {
    // On a tall phone screen the shorter side alone would make the cards tiny.
    const base = Math.max(Math.min(width, height), Math.max(width, height) * 0.62);
    const cell = base * CELL;
    const halfWide = (cell * TILE) / 2;
    const halfTall = halfWide * ASPECT;
    return {
      cell,
      halfWide,
      halfTall,
      rowStep: halfTall * 2 + cell * (1 - TILE),
      along: { x: Math.cos(LEAN), y: Math.sin(LEAN) },
      across: { x: -Math.sin(LEAN), y: Math.cos(LEAN) },
      cx: width / 2 + pointer.x * 24,
      cy: height / 2 + pointer.y * 16,
      shiftX: travel.x - Math.floor(travel.x),
      shiftY: travel.y - Math.floor(travel.y),
    };
  }

  // Each card's place on the flat field, relative to the middle, and its shot.
  function* cardsIn(grid, rowsAbove, rowsBelow, columns, count) {
    for (let row = -rowsAbove; row <= rowsBelow; row += 1) {
      for (let column = -columns; column <= columns; column += 1) {
        const u = (column + grid.shiftX) * grid.cell;
        const v = (row + grid.shiftY) * grid.rowStep;
        yield {
          x: u * grid.along.x + v * grid.across.x,
          y: u * grid.along.y + v * grid.across.y,
          shot: pick(column - Math.floor(travel.x), row - Math.floor(travel.y), count),
        };
      }
    }
  }

  function drawBall() {
    const grid = layout();
    const reach = Math.max(width, height) * REACH;
    // Only cards with some part still on the near side of the ball.
    const rows = Math.ceil((reach * Math.PI) / 2 / grid.rowStep) + 1;
    const columns = Math.ceil((reach * Math.PI) / 2 / grid.cell) + 1;
    const near = [...cardsIn(grid, rows, rows, columns, glCards.count)].filter(
      (card) => Math.hypot(card.x, card.y) < reach * 1.62 + grid.halfWide,
    );
    drawn = { grid, reach, cards: near };
    const cards = near
      .map((card) => ({ x: card.x * ratio, y: card.y * ratio, shot: card.shot }));
    glCards.draw({
      cards,
      middle: { x: grid.cx * ratio, y: grid.cy * ratio },
      along: grid.along,
      across: grid.across,
      half: { x: grid.halfWide * ratio, y: grid.halfTall * ratio },
      reach: reach * ratio,
    });
  }

  /*
   * The flat fallback: a point of the field tipped back by TIP and seen from
   * EYE away — the higher it lies, the further off and the smaller.
   */
  function onPlane(x, y, eye) {
    const away = -y * Math.sin(TIP);
    const scale = eye / (eye + away);
    return { x: x * scale, y: y * Math.cos(TIP) * scale, scale };
  }

  function drawFlat() {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!sprites.length) {
      return;
    }
    const grid = layout();
    const eye = Math.max(width, height) * EYE;
    // Far rows shrink, so the plane needs more of them above than below.
    const below = Math.ceil(height / grid.rowStep) + 1;
    const above = Math.ceil((height * 3) / grid.rowStep) + 2;
    const columns = Math.ceil((width * 2.2) / grid.cell) + 2;
    for (const card of cardsIn(grid, above, below, columns, sprites.length)) {
      const centre = onPlane(card.x, card.y, eye);
      // Far off, the cards fade into the paper rather than end at a line.
      const fade = Math.min(1, (centre.scale - 0.32) / 0.22);
      const offside = Math.abs(centre.x) - grid.halfWide * 2 > width / 2;
      if (fade <= 0 || offside || Math.abs(centre.y) > height) {
        continue;
      }
      // The card's own two half-axes, as the plane foreshortens them here.
      const right = onPlane(
        card.x + grid.along.x * grid.halfWide,
        card.y + grid.along.y * grid.halfWide,
        eye,
      );
      const down = onPlane(
        card.x + grid.across.x * grid.halfTall,
        card.y + grid.across.y * grid.halfTall,
        eye,
      );
      context.globalAlpha = fade;
      context.setTransform(
        (right.x - centre.x) * ratio,
        (right.y - centre.y) * ratio,
        (down.x - centre.x) * ratio,
        (down.y - centre.y) * ratio,
        (grid.cx + centre.x) * ratio,
        (grid.cy + centre.y) * ratio,
      );
      context.drawImage(sprites[card.shot], -1, -1, 2, 2);
    }
    context.globalAlpha = 1;
  }

  // The card under a point of the screen: back from the ball to the flat
  // field (the inverse of the vertex shader's sin(r)/r), then into each card.
  function cardAt(clientX, clientY) {
    if (!drawn || !glCards) {
      return null;
    }
    const rect = canvas.getBoundingClientRect();
    const { grid, reach, cards } = drawn;
    const qx = clientX - rect.left - grid.cx;
    const qy = clientY - rect.top - grid.cy;
    const away = Math.hypot(qx, qy) / reach;
    if (away >= 0.98) {
      return null;
    }
    const angle = Math.asin(away);
    const grow = away < 0.0001 ? 1 : angle / away;
    const px = qx * grow;
    const py = qy * grow;
    for (const card of cards) {
      const dx = px - card.x;
      const dy = py - card.y;
      const u = (dx * grid.along.x + dy * grid.along.y) / grid.halfWide;
      const v = (dx * grid.across.x + dy * grid.across.y) / grid.halfTall;
      if (Math.abs(u) ** SQUIRCLE + Math.abs(v) ** SQUIRCLE <= 1) {
        return shown[card.shot] ?? null;
      }
    }
    return null;
  }

  function draw() {
    if (glCards) {
      drawBall();
    } else {
      drawFlat();
    }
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
      const loaded = images.filter(Boolean);
      shown = images.flatMap((image, index) => (image ? [index] : []));
      if (glCards) {
        glCards.setShots(loaded);
      } else {
        sprites = loaded.map(toSprite);
      }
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

  function onCanvasMove(event) {
    canvas.style.cursor = cardAt(event.clientX, event.clientY) === null ? '' : 'pointer';
  }

  function onCanvasClick(event) {
    const index = cardAt(event.clientX, event.clientY);
    if (index !== null) {
      onPick(index);
    }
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
  if (onPick) {
    canvas.addEventListener('pointermove', onCanvasMove);
    canvas.addEventListener('click', onCanvasClick);
  }

  return () => {
    canvas.removeEventListener('pointermove', onCanvasMove);
    canvas.removeEventListener('click', onCanvasClick);
    stop();
    observer.disconnect();
    resizeObserver.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
