/*
 * The comets on the AI subdomain as pearl (user, 2026-11-14): milky white
 * flowing shapes that turn lavender, pink and sky where they fold, with a
 * thin-film rainbow only along their curves, like the inside of a shell or a
 * soap film. The vortex draws where the comets are as a plain white mask;
 * this lays the colour over it in WebGL, blurring the mask smooth first.
 *
 * createSheen(canvas, { level, solid, side, scale, dome, spill }) → { mask, begin(width, height), render(time), resize() },
 * or null without WebGL (the comets are then left out). `mask` is a 2D context to draw into,
 * in CSS pixels once `begin` has set it up for the frame. `dome` rounds the
 * top of each drop up to a ball instead of leaving it flat, and `spill` is
 * how much of a wet haze lies round the body.
 */

// The mask is a power-of-two square, so it can be blurred through its mipmaps.
const MASK = 512;
// The colour canvas, as a share of the screen: the pearl has no fine detail.
const SCALE = 0.5;

const VERTEX = `
attribute vec2 corner;
varying vec2 uv;
void main() {
  uv = corner * 0.5 + 0.5;
  uv.y = 1.0 - uv.y;
  gl_Position = vec4(corner, 0.0, 1.0);
}
`;

const FRAGMENT = `
precision highp float;
uniform sampler2D mask;
uniform float time;
uniform vec2 texel;
// Where the liquid's surface lies in the blurred mask, and how solid it is.
uniform float level;
uniform float solid;
uniform float dome;
uniform float spill;
#define LEVEL level
varying vec2 uv;

float at(vec2 p) {
  return texture2D(mask, p, 1.5).a;
}

// The mask blurred wide and soft: a few taps of an already softened level.
float soft(vec2 p) {
  vec2 x = vec2(texel.x * 4.0, 0.0);
  vec2 y = vec2(0.0, texel.y * 4.0);
  return at(p) * 0.4 + (at(p + x) + at(p - x) + at(p + y) + at(p - y)) * 0.15;
}

// The mask blurred far wider, past the edge of a drop: it keeps rising to
// the middle of each, so it says how deep inside one a point lies.
float deep(vec2 p) {
  vec2 x = vec2(texel.x * 6.0, 0.0);
  vec2 y = vec2(0.0, texel.y * 6.0);
  return (texture2D(mask, p + x, 3.0).a + texture2D(mask, p - x, 3.0).a +
          texture2D(mask, p + y, 3.0).a + texture2D(mask, p - y, 3.0).a) * 0.25;
}

// Smooth value noise and a few octaves of it: the liquid's slow currents.
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    sum += noise(p) * weight;
    p = p * 2.03 + vec2(1.7, 9.2);
    weight *= 0.5;
  }
  return sum;
}

// Thin-film colour: a rainbow that comes round as the film thickens.
vec3 film(float t) {
  return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
}

// The pearl's colours round a circle: pink, lilac, sky.
vec3 shellHue(float t) {
  vec3 pink = vec3(1.0, 0.84, 0.94);
  vec3 lilac = vec3(0.86, 0.82, 1.0);
  vec3 sky = vec3(0.82, 0.93, 1.0);
  float x = fract(t) * 3.0;
  return x < 1.0 ? mix(pink, lilac, smoothstep(0.0, 1.0, x))
       : x < 2.0 ? mix(lilac, sky, smoothstep(1.0, 2.0, x))
       : mix(sky, pink, smoothstep(2.0, 3.0, x));
}

// The liquid's height over the screen: nothing below the surface line, then
// rising steeply and flattening on top, as a drop held by its own tension.
float height(float d) {
  float h = clamp((d - LEVEL) / 0.35, 0.0, 1.0);
  return sqrt(h * (2.0 - h));
}

// The surface at p: the steep rise from the edge, and with a dome, the top
// rounding on up to the middle of the drop as a ball's does, not flat.
float surface(vec2 p) {
  float h = height(soft(p));
  if (dome <= 0.0) {
    return h;
  }
  float c = clamp(deep(p) / 0.75, 0.0, 1.0);
  return h * mix(1.0, 0.2 + 0.8 * sqrt(c * (2.0 - c)), dome) * (1.0 + dome);
}

void main() {
  // The mask is read through a flowing current, so the drops wander and swell.
  vec2 current = vec2(fbm(uv * 4.0 + vec2(0.0, time * 0.18)),
                      fbm(uv * 4.0 + vec2(5.2, -time * 0.15))) - 0.5;
  vec2 p = uv + current * 0.03;
  float d = soft(p);
  if (d < 0.008) {
    gl_FragColor = vec4(0.0);
    return;
  }
  float e = texel.x * 2.5;
  float marble = fbm(p * 9.0 + current * 3.0 + vec2(time * 0.08, 0.0));

  // The body: one surface over the whole field, so drops pull together into
  // one where they meet, draw out into a neck and tear apart when it thins.
  float body = smoothstep(LEVEL - 0.025, LEVEL + 0.025, d);
  // Slow rings and a fine grain running over the surface.
  float rings = 0.03 * sin(d * 90.0 - time * 2.2 + marble * 3.0);
  vec2 grain = vec2(fbm(p * 30.0 + current * 4.0 + vec2(time * 0.1, 0.0)),
                    fbm(p * 30.0 + vec2(3.1, 7.7) - current * 4.0)) - 0.5;
  vec2 rise = vec2(surface(p + vec2(e, 0.0)) - surface(p - vec2(e, 0.0)),
                   surface(p + vec2(0.0, e)) - surface(p - vec2(0.0, e)));
  vec3 normal = normalize(vec3(-rise * 3.0 + grain * 0.08 + rise * rings * 8.0, 1.0));
  normal.y = -normal.y;

  // A mirror: what it shows is all its colour, and like mercury it takes in
  // the whole room, so the least turn of the surface swings what it shows.
  // Above, a milky pearl sky; lower, a soft lavender ground, never dark; and
  // the pearl's own pink, lilac and sky sliding round with the turn.
  vec2 look = normal.xy * 2.6;
  float tilt = 1.0 - normal.z;
  float lit = smoothstep(-1.3, 0.9, look.y - look.x * 0.3);
  float turn = atan(look.y + 0.001, look.x) / 6.28318;
  vec3 hue = shellHue(turn + marble * 0.35 + uv.x * 0.3 - uv.y * 0.2 + time * 0.02);
  vec3 pearl = vec3(0.97, 0.96, 1.0);
  vec3 ground = vec3(0.74, 0.72, 0.86);
  vec3 color = mix(ground, pearl, lit) * mix(vec3(1.0), hue, 0.55);
  // Along the rim, where it rolls under, the colour clears and brightens.
  float fresnel = smoothstep(0.3, 0.85, tilt);
  color = mix(color, min(hue * 1.06, 1.0), 0.6 * fresnel);
  // The bright window mercury always carries, bent round the top of the drop.
  color = mix(color, vec3(1.0), 0.75 * smoothstep(0.78, 0.9, lit) * (1.0 - fresnel));

  // The lights on it: a broad soft one that rounds it, and small hard ones.
  vec3 key = normalize(vec3(-0.35, 0.55, 1.0));
  float broad = pow(max(dot(normal, key), 0.0), 8.0);
  float glint = smoothstep(0.965, 0.99, dot(normal, key)) +
                0.7 * smoothstep(0.985, 0.998, dot(normal, normalize(vec3(0.55, -0.35, 1.0))));
  color += vec3(0.1) * broad + vec3(0.95) * glint * body;

  // Around the body, a faint tinted spill where the liquid has run thin.
  float haze = smoothstep(0.008, LEVEL, d) * spill;
  vec3 tint = mix(pearl, hue, 0.6);
  vec3 shade = mix(tint, min(color, 1.0), body);
  float alpha = max(body * solid, haze);
  gl_FragColor = vec4(shade * alpha, alpha);
}
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

export function createSheen(
  canvas,
  { level = 0.13, solid = 0.97, side = MASK, scale = SCALE, dome = 0, spill = 0.16 } = {},
) {
  const gl = canvas?.getContext('webgl', { premultipliedAlpha: true, alpha: true });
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

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const time = gl.getUniformLocation(program, 'time');
  gl.uniform1f(gl.getUniformLocation(program, 'level'), level);
  gl.uniform1f(gl.getUniformLocation(program, 'solid'), solid);
  gl.uniform1f(gl.getUniformLocation(program, 'dome'), dome);
  gl.uniform1f(gl.getUniformLocation(program, 'spill'), spill);
  gl.uniform2f(gl.getUniformLocation(program, 'texel'), 1 / side, 1 / side);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = side;
  maskCanvas.height = side;
  const mask = maskCanvas.getContext('2d');

  return {
    mask,

    resize() {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * scale));
      canvas.height = Math.max(1, Math.round(rect.height * scale));
    },

    // Clears the mask and maps it onto a screen `width` × `height` CSS pixels.
    begin(width, height) {
      mask.setTransform(1, 0, 0, 1, 0, 0);
      mask.clearRect(0, 0, side, side);
      mask.setTransform(side / Math.max(1, width), 0, 0, side / Math.max(1, height), 0, 0);
      mask.lineCap = 'round';
      mask.lineJoin = 'round';
    },

    render(seconds) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1f(time, seconds);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
