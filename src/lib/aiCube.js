/*
 * The shape in the middle of the AI landing: a blue rounded cube — the site's
 * square, made solid — held in a clear, softly wobbling shell, the two turning
 * slowly together. Ray-marched in one WebGL fragment shader on a transparent
 * canvas, so it sits on the page's paper with nothing behind it.
 *
 * attachAiCube(canvas) → cleanup. Without WebGL the canvas stays empty and
 * the CSS fallback square behind it shows instead.
 *
 * A `cube:detail` event on the canvas ({ detail: { src, crop } }, `crop`
 * being [left, top, side]) puts that piece of interface on the core's faces,
 * running like liquid under the blue's sheen; the next one fades in while the
 * cube whirls round. Without one the core stays plain blue.
 *
 * `frosted` (the AI subdomain) trades the blue for milky glass, turning
 * corner-on: the case pressed right up under it, sharp along the bottom and
 * fading into frost towards the top, still running like liquid.
 *
 * `open` (with `frosted`, the game at the bottom of the subdomain's home,
 * user 2026-11-18) takes the lid off: the same glass, hollow, tipped so the
 * opening shows, and a `cube:fill` event ({ detail: share }) brings the
 * mercury in it up to that share of its depth, the same mirror as the
 * cursor's (lib/aiSheen), its top rolled round where it meets the walls.
 */

import { NET_GLSL } from './cubeNet.js';

const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 resolution;
uniform float time;
uniform vec2 tilt;
uniform sampler2D pictureFrom;
uniform sampler2D pictureTo;
uniform float blend;
uniform float textured;
uniform float spin;
uniform float yaw;
uniform float netFrom;
uniform float netTo;
uniform float level;

mat3 rotation(float yaw, float pitch) {
  float cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) *
         mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp);
}

float roundBox(vec3 p, vec3 size, float radius) {
  vec3 q = abs(p) - size + radius;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - radius;
}

// A slow ripple over the surface, so both bodies read as liquid, not plastic.
float ripple(vec3 p, float amount, float speed) {
  return amount * sin(3.1 * p.x + time * speed) * sin(2.7 * p.y + time * speed * 1.3) *
         sin(2.9 * p.z + time * speed * 0.8);
}

mat3 turn;

#ifdef OPEN
// The hollow: the inside of the walls, running on up through where the lid was.
float hollow(vec3 q) {
  return roundBox(q - vec3(0.0, 0.5, 0.0), vec3(0.5, 1.0, 0.5), 0.12);
}
#endif

float core(vec3 p) {
  vec3 q = turn * p;
#ifdef OPEN
  // The mercury, lying in the bottom up to its level, rolled round at the top
  // where it draws back from the walls, and trembling as it fills.
  if (level < 0.01) {
    return 10.0;
  }
  float depth = level * 1.04;
  return roundBox(q - vec3(0.0, -0.5 + depth * 0.5, 0.0), vec3(0.49, depth * 0.5, 0.49),
                  min(0.13, depth * 0.5)) + ripple(q * 2.2, 0.006, 2.4);
#endif
#ifdef FROSTED
  return roundBox(q, vec3(0.555), 0.16) + ripple(q, 0.012, 1.2);
#else
  return roundBox(q, vec3(0.4), 0.13) + ripple(q, 0.032, 1.2);
#endif
}

float shell(vec3 p) {
  vec3 q = turn * p;
#ifdef OPEN
  return max(roundBox(q, vec3(0.6), 0.2), -hollow(q)) + ripple(q * 1.2, 0.008, 0.7);
#endif
#ifdef FROSTED
  return roundBox(q, vec3(0.6), 0.2) + ripple(q * 1.2, 0.02, 0.7);
#else
  return roundBox(q, vec3(0.66), 0.4) + ripple(q * 1.2, 0.05, 0.7);
#endif
}

vec3 normalOf(vec3 p, bool inner) {
  vec2 e = vec2(0.0015, 0.0);
  if (inner) {
    return normalize(vec3(core(p + e.xyy) - core(p - e.xyy), core(p + e.yxy) - core(p - e.yxy),
                          core(p + e.yyx) - core(p - e.yyx)));
  }
  return normalize(vec3(shell(p + e.xyy) - shell(p - e.xyy), shell(p + e.yxy) - shell(p - e.yxy),
                        shell(p + e.yyx) - shell(p - e.yyx)));
}

float march(vec3 origin, vec3 direction, bool inner) {
  float t = 0.0;
  for (int i = 0; i < 80; i++) {
    vec3 p = origin + direction * t;
    float d = inner ? core(p) : shell(p);
    if (d < 0.001) return t;
    t += d * 0.8;
    if (t > 6.0) break;
  }
  return -1.0;
}

// The case's interface on whichever face the point is on, running slowly like
// liquid; the last case's fades out under the next one.
${NET_GLSL}

vec3 picture(vec3 q, vec3 n, float blur) {
  vec3 a = abs(n);
  vec2 f;
  if (a.z >= a.x && a.z >= a.y) {
    f = vec2(q.x * sign(n.z), -q.y);
  } else if (a.x >= a.y) {
    f = vec2(-q.z * sign(n.x), -q.y);
  } else {
    f = vec2(q.x, q.z * sign(n.y));
  }
  f = f / 0.84 + 0.5;
  f += 0.02 * vec2(sin(f.y * 7.0 + time * 1.1), sin(f.x * 6.0 - time * 0.9));
  f = clamp(f, 0.004, 0.996);
#ifdef FROSTED
  // Seen through frosted glass: blur picks a smaller, softer level of it.
  vec2 from = netFrom > 0.5 ? netCell(f, n) : f;
  vec2 to = netTo > 0.5 ? netCell(f, n) : f;
  return mix(texture2D(pictureFrom, from, blur).rgb, texture2D(pictureTo, to, blur).rgb, blend);
#else
  return mix(texture2D(pictureFrom, f).rgb, texture2D(pictureTo, f).rgb, blend);
#endif
}

#ifdef OPEN
// The pearl's colours round a circle: pink, lilac, sky (as in lib/aiSheen).
vec3 shellHue(float t) {
  vec3 pink = vec3(1.0, 0.84, 0.94);
  vec3 lilac = vec3(0.86, 0.82, 1.0);
  vec3 sky = vec3(0.82, 0.93, 1.0);
  float x = fract(t) * 3.0;
  return x < 1.0 ? mix(pink, lilac, smoothstep(0.0, 1.0, x))
       : x < 2.0 ? mix(lilac, sky, smoothstep(1.0, 2.0, x))
       : mix(sky, pink, smoothstep(2.0, 3.0, x));
}

// Mercury: a mirror of a milky room, lavender low down, the bright window
// above, pink, lilac and sky sliding round with the turn of the surface.
vec3 mercury(vec3 p, vec3 direction, vec3 light) {
  vec3 n = normalOf(p, true);
  vec3 r = reflect(direction, n);
  float lit = smoothstep(-0.7, 0.8, r.y - r.x * 0.3);
  vec3 hue = shellHue(atan(r.y, r.x) / 6.28318 + p.x * 0.4 + time * 0.03);
  vec3 color = mix(vec3(0.74, 0.72, 0.86), vec3(0.97, 0.96, 1.0), lit) * mix(vec3(1.0), hue, 0.5);
  float rim = pow(1.0 - clamp(dot(n, -direction), 0.0, 1.0), 2.0);
  color = mix(color, min(hue * 1.06, 1.0), 0.55 * rim);
  color = mix(color, vec3(1.0), 0.7 * smoothstep(0.8, 0.95, lit) * (1.0 - rim));
  return color + vec3(0.9) * smoothstep(0.96, 0.99, dot(r, light));
}
#endif

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * resolution) / resolution.y;
#ifdef OPEN
  // Upright and tipped towards the eye, so the opening shows, turning slowly.
  turn = rotation(0.785 + time * 0.12 + tilt.x * 0.5, -0.55 + tilt.y * 0.3);
#elif defined(FROSTED)
  // Tipped corner-on, so it reads as a rounded hexagon, and turning; a new
  // case gives it an extra quarter turn.
  turn = rotation(0.785 + yaw + spin + tilt.x, 0.62 + sin(time * 0.19) * 0.08 + tilt.y);
#else
  turn = rotation(time * 0.32 + spin + tilt.x, 0.55 + sin(time * 0.21) * 0.25 + tilt.y);
#endif

  vec3 origin = vec3(0.0, 0.0, 4.0);
  vec3 direction = normalize(vec3(uv, -1.75));
  vec3 light = normalize(vec3(-0.55, 0.85, 0.55));
  vec3 fill = normalize(vec3(0.8, -0.2, 0.6));

  float hit = march(origin, direction, false);
#ifdef OPEN
  // Seen down through the opening, the mercury is bare.
  float pool = march(origin, direction, true);
  if (pool > 0.0 && (hit < 0.0 || pool < hit)) {
    gl_FragColor = vec4(mercury(origin + direction * pool, direction, light), 1.0);
    return;
  }
#endif
  if (hit < 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 surface = origin + direction * hit;
  vec3 normal = normalOf(surface, false);
  float facing = clamp(dot(normal, -direction), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 3.0);
  float shine = pow(max(dot(reflect(direction, normal), light), 0.0), 60.0);

  // Through the shell to the core, bent a little as through water.
  vec3 inside = refract(direction, normal, 0.92);
  float coreHit = march(surface + inside * 0.01, inside, true);

#ifdef FROSTED
  // Milky glass, its faces apart in tone, brighter towards the edges; the
  // case inside paled and softened by it, the deeper the paler.
  vec3 frost = vec3(0.95, 0.95, 0.968) * (0.93 + 0.07 * (dot(normal, light) * 0.5 + 0.5));
  vec3 glass = mix(frost, vec3(1.0), fresnel * 0.8);
  float cover = 0.6 + fresnel * 0.32;
#ifdef OPEN
  // Inside, the walls are clear glass the page shows through (user,
  // 2026-12-05: grey before), each wall a breath apart in tone and milkier
  // towards its edges, so the hollow still reads; the cut rim round the
  // opening catches the light.
  // More glass (user, 2026-12-16): the walls thinner and clearer, the page
  // showing through, brighter and faintly pearly towards their edges.
  // Clearer still while empty (user, 2026-12-16).
  cover = 0.04 + fresnel * 0.3;
  glass = mix(glass, shellHue(dot(normal, light) * 0.35 + fresnel * 0.6 + time * 0.02), 0.08 + 0.3 * fresnel);
  vec3 q = turn * surface;
  float within = 1.0 - smoothstep(0.0, 0.02, abs(hollow(q)) - abs(roundBox(q, vec3(0.6), 0.2)) + 0.01);
  float side = 0.9 + 0.1 * max(dot(normal, light), 0.0);
  float deep = mix(0.94, 1.0, smoothstep(-0.5, 0.55, q.y));
  glass = mix(glass, vec3(0.97, 0.96, 1.0) * side * deep, within);
  cover = mix(cover, 0.04 + fresnel * 0.25, within);
  float rim = smoothstep(0.42, 0.5, q.y) * (1.0 - within);
  glass = mix(glass, vec3(1.0), rim * 0.7);
  cover = max(cover, rim * 0.4);
  // A light pink haze rising from the bottom, so the clear cube still
  // shows on the page (user, 2026-12-16).
  float low = 1.0 - smoothstep(-0.7, 0.45, q.y);
  glass = mix(glass, vec3(1.0, 0.72, 0.87), low * 0.85);
  cover = max(cover, low * 0.62);
  // Through the walls, the mercury dimmed by the frost.
  if (coreHit > 0.0) {
    vec3 seen = mercury(surface + inside * (coreHit + 0.01), inside, light);
    glass = mix(seen, glass, 0.55 + fresnel * 0.35);
    cover = 0.95;
  }
#else
  if (coreHit > 0.0) {
    vec3 at = surface + inside * (coreHit + 0.01);
    vec3 n = normalOf(at, true);
    // Sharp where it lies along the bottom, frosted over towards the top.
    float haze = smoothstep(-0.45, 0.55, at.y);
    vec3 seen = picture(turn * at, turn * n, haze * 3.4) * (0.86 + 0.18 * max(dot(n, light), 0.0));
    seen = mix(seen, frost, 0.04 + 0.42 * haze);
    glass = mix(seen, glass, 0.1 + 0.25 * haze + fresnel * 0.55);
    cover = 0.96;
  }
#endif
#ifdef OPEN
  // A wetter glint on the clear walls.
  shine = shine * 1.8 + 0.35 * pow(max(dot(reflect(direction, normal), normalize(vec3(0.6, 0.5, 0.6))), 0.0), 24.0);
#endif
  glass += vec3(1.0) * shine * 0.3;
  cover = clamp(cover + shine * 0.3, 0.0, 1.0);
  gl_FragColor = vec4(glass * cover, cover);
  return;
#endif

  // Clear glass: barely there face-on, milky and bright towards its edges.
  vec3 color = mix(vec3(0.86, 0.9, 0.95), vec3(1.0), fresnel);
  float alpha = 0.16 + fresnel * 0.7;

  if (coreHit > 0.0) {
    vec3 p = surface + inside * (coreHit + 0.01);
    vec3 n = normalOf(p, true);
    float diffuse = max(dot(n, light), 0.0);
    float soft = max(dot(n, fill), 0.0);
    float rim = pow(1.0 - clamp(dot(n, -inside), 0.0, 1.0), 2.5);
    float glint = pow(max(dot(reflect(inside, n), light), 0.0), 36.0);
    // Liquid blue: a rich blue all over, lighter towards the top, the faces
    // apart in tone, small wet highlights that slide with the ripple.
    float height = clamp(p.y * 1.1 + 0.5, 0.0, 1.0);
    vec3 deep = vec3(0.05, 0.13, 0.78);
    vec3 bright = vec3(0.22, 0.45, 1.0);
    vec3 blue = mix(deep, bright, clamp(0.35 * height + 0.6 * diffuse, 0.0, 1.0));
    blue += vec3(0.04, 0.1, 0.35) * soft * 0.35;
    // The sheen: a cyan-to-violet shimmer, as on oil on water, strongest
    // where a face turns away and drifting as the cube turns.
    vec3 play = 0.5 + 0.5 * cos(6.2831 * (dot(n, -inside) * 0.9 + p.y * 0.6 + time * 0.05) +
                                vec3(0.0, 2.1, 4.2));
    vec3 sheen = mix(vec3(0.3, 0.85, 1.0), vec3(0.75, 0.45, 1.0), play.x) * (0.6 + 0.4 * play.y);
    blue += sheen * (0.08 + rim * 0.55);
    blue += vec3(1.0) * glint * 0.55;
    // With a case on it, its interface fills the faces and the blue stays as
    // the liquid it sits in: deep along the edges, a tint and the sheen on top.
    vec3 q = turn * p;
    vec3 shown = picture(q, turn * n, 0.0) * (0.72 + 0.38 * diffuse);
    shown = mix(shown, deep + sheen * 0.4, 0.12 + rim * 0.7);
    shown += sheen * rim * 0.3 + vec3(1.0) * glint * 0.45;
    blue = mix(blue, shown, textured);
    // The shell's milk lies over the core, thicker towards its edges.
    color = mix(blue, vec3(0.92, 0.95, 1.0), 0.04 + fresnel * 0.45);
    // Not quite solid: a breath of the paper shows through the faces.
    alpha = 0.88 + 0.12 * rim;
  }

  shine *= 0.5;
  color += vec3(1.0) * shine;
  alpha = clamp(alpha + shine, 0.0, 1.0);
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

// The frosted cube's turn at which its bottom face, the one nearest the
// viewer, stands upright (see show's `hold`).
const HOLD_YAW = 0;
// How fast the pointer's tilt may follow it, in shares of the screen a second.
const TILT_RATE = 0.45;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

export function attachAiCube(canvas, { frosted = false, open = false } = {}) {
  const gl = canvas?.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) {
    return () => {};
  }

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(
    gl,
    gl.FRAGMENT_SHADER,
    `${frosted ? '#define FROSTED\n' : ''}${open ? '#define OPEN\n' : ''}${FRAGMENT}`,
  );
  if (!vertex || !fragment) {
    return () => {};
  }

  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    return () => {};
  }

  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const resolution = gl.getUniformLocation(program, 'resolution');
  const time = gl.getUniformLocation(program, 'time');
  const tilt = gl.getUniformLocation(program, 'tilt');
  const blend = gl.getUniformLocation(program, 'blend');
  const textured = gl.getUniformLocation(program, 'textured');
  const spinAt = gl.getUniformLocation(program, 'spin');
  const yawAt = gl.getUniformLocation(program, 'yaw');
  const levelAt = gl.getUniformLocation(program, 'level');
  const netAt = [gl.getUniformLocation(program, 'netFrom'), gl.getUniformLocation(program, 'netTo')];
  // Whether each picture is a laid-out net of six faces (lib/cubeNet.js).
  let nets = [false, false];
  gl.uniform1i(gl.getUniformLocation(program, 'pictureFrom'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'pictureTo'), 1);
  // Two pictures: the one showing and the one fading in over it.
  const pictures = [gl.createTexture(), gl.createTexture()];
  pictures.forEach((texture) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });
  const PICTURE_SIDE = 1024;
  const sheet = document.createElement('canvas');
  sheet.width = PICTURE_SIDE;
  sheet.height = PICTURE_SIDE;
  const sheetContext = sheet.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let frame = 0;
  let visible = true;
  let clock = 2;
  let last = performance.now();
  // The fade from one picture to the next (0 → 1), how much picture shows at
  // all (none until the first has loaded), and the whirl as it changes.
  let fade = 1;
  let shown = 0;
  let showTarget = 0;
  // The turn a new case gives the cube, and how far it has come round.
  let spin = 0;
  let spinTarget = 0;
  // How far the frosted cube has turned on its own. A picture shown with
  // `hold` (a face, user 2026-12-16) brings it round to stand upright
  // towards the viewer and keeps it there; the next one lets it turn on.
  let yaw = clock * 0.3;
  let holding = false;
  let wanted = null;
  // How full the open cube is, easing up to where the poured mercury has brought it.
  let level = 0;
  let levelTarget = 0;

  canvas.classList.add('is-live');

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function draw() {
    gl.uniform2f(resolution, canvas.width, canvas.height);
    gl.uniform1f(time, clock);
    gl.uniform1f(blend, fade);
    gl.uniform1f(textured, shown);
    gl.uniform1f(spinAt, spin);
    gl.uniform1f(yawAt, yaw);
    gl.uniform1f(levelAt, level);
    gl.uniform1f(netAt[0], nets[0] ? 1 : 0);
    gl.uniform1f(netAt[1], nets[1] ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pictures[0]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, pictures[1]);
    gl.uniform2f(tilt, pointer.x * 0.5, pointer.y * 0.35);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now) {
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    // A new case turns the cube a quarter round, quick at first, then easing in.
    spin += (spinTarget - spin) * Math.min(1, delta * 3.2);
    clock += delta;
    if (holding) {
      // The nearest whole turn at which the bottom face stands upright.
      const goal = HOLD_YAW - spin;
      const near = goal + Math.PI * 2 * Math.round((yaw - goal) / (Math.PI * 2));
      yaw += (near - yaw) * Math.min(1, delta * 2.4);
    } else {
      yaw += delta * 0.3;
    }
    fade = Math.min(1, fade + delta * 1.6);
    shown += (showTarget - shown) * Math.min(1, delta * 3);
    level += (levelTarget - level) * Math.min(1, delta * 4);
    // The tilt after the pointer eases in, and never faster than TILT_RATE
    // a second: a mouse flung across the screen no longer whips the cube
    // round (user, 2026-12-16).
    const most = TILT_RATE * delta;
    const ease = (from, to) => from + Math.max(-most, Math.min(most, (to - from) * Math.min(1, delta * 2.4)));
    pointer.x = ease(pointer.x, pointer.tx);
    pointer.y = ease(pointer.y, pointer.ty);
    draw();
    frame = visible && !document.hidden ? requestAnimationFrame(tick) : 0;
  }

  function start() {
    if (reduceMotion || frame || !visible || document.hidden) {
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  // The new picture goes on the second texture and fades in over the first,
  // which takes it over once the fade is done.
  function show({ src, crop, net = false, hold = false }) {
    wanted = src;
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      if (wanted !== src) {
        return;
      }
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      // [left, top, side], or [left, top, width, height] for a piece
      // stretched to fill the square face.
      const [left, top, size, height = size] = crop ?? [
        (image.naturalWidth - side) / 2,
        (image.naturalHeight - side) / 2,
        side,
      ];
      sheetContext.fillStyle = '#ffffff';
      sheetContext.fillRect(0, 0, PICTURE_SIDE, PICTURE_SIDE);
      if (net) {
        sheetContext.drawImage(image, 0, 0, PICTURE_SIDE, PICTURE_SIDE);
      } else {
        sheetContext.drawImage(image, left, top, size, height, 0, 0, PICTURE_SIDE, PICTURE_SIDE);
      }
      if (showTarget > 0) {
        pictures.reverse();
        nets.reverse();
        fade = 0;
        spinTarget += Math.PI / 2;
      } else {
        fade = 1;
      }
      const upload = (texture) => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        gl.generateMipmap(gl.TEXTURE_2D);
      };
      upload(pictures[1]);
      nets[1] = net;
      holding = hold;
      if (showTarget === 0) {
        upload(pictures[0]);
        nets[0] = net;
      }
      showTarget = 1;
      if (reduceMotion) {
        fade = 1;
        shown = 1;
        spin = spinTarget;
        if (holding) {
          yaw = HOLD_YAW - spin;
        }
      }
      draw();
    };
    image.src = src;
  }

  function onDetail(event) {
    if (event.detail?.src) {
      show(event.detail);
    }
  }

  function onFill(event) {
    levelTarget = Math.min(1, Math.max(0, event.detail ?? 0));
    if (reduceMotion) {
      level = levelTarget;
      draw();
    }
  }

  function onPointerMove(event) {
    const clamp = (value) => Math.max(-0.5, Math.min(0.5, value));
    pointer.tx = clamp(event.clientX / window.innerWidth - 0.5);
    pointer.ty = clamp(event.clientY / window.innerHeight - 0.5);
  }

  function onVisibility() {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      start();
    } else {
      stop();
    }
  });
  const resizeObserver = new ResizeObserver(() => {
    resize();
    draw();
  });

  resize();
  draw();
  observer.observe(canvas);
  resizeObserver.observe(canvas);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('cube:detail', onDetail);
  canvas.addEventListener('cube:fill', onFill);
  start();

  return () => {
    stop();
    observer.disconnect();
    resizeObserver.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('cube:detail', onDetail);
    canvas.removeEventListener('cube:fill', onFill);
    canvas.classList.remove('is-live');
  };
}
