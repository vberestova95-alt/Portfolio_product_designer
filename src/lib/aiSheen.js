/*
 * The comets on the AI subdomain as pearl (user, 2026-11-14): milky white
 * flowing shapes that turn lavender, pink and sky where they fold, with a
 * thin-film rainbow only along their curves, like the inside of a shell or a
 * soap film. The vortex draws where the comets are as a plain white mask;
 * this lays the colour over it in WebGL, blurring the mask smooth first.
 *
 * createSheen(canvas) → { mask, begin(width, height), render(time), resize() },
 * or null without WebGL (the comets are then left out). `mask` is a 2D context to draw into,
 * in CSS pixels once `begin` has set it up for the frame.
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

void main() {
  // The mask is read through a flowing current, so its edges run and curl.
  vec2 current = vec2(fbm(uv * 4.0 + vec2(0.0, time * 0.18)),
                      fbm(uv * 4.0 + vec2(5.2, -time * 0.15))) - 0.5;
  vec2 p = uv + current * 0.038;
  float d = soft(p);
  if (d < 0.004) {
    gl_FragColor = vec4(0.0);
    return;
  }
  float e = texel.x * 5.0;
  vec2 slope = vec2(soft(p + vec2(e, 0.0)) - soft(p - vec2(e, 0.0)),
                    soft(p + vec2(0.0, e)) - soft(p - vec2(0.0, e)));
  float fold = smoothstep(0.02, 0.35, length(slope) * 3.0);
  // Marbled: the film thickens and thins in streaks carried by the current.
  float marble = fbm(p * 9.0 + current * 3.0 + vec2(time * 0.08, 0.0));
  float thickness = 0.55 + d * 0.35 + uv.x * 0.3 - uv.y * 0.2 + time * 0.02 + (marble - 0.5) * 0.35;

  // Milk with a hint of lavender, tinted pastel by the film, and more so on the folds.
  vec3 pearl = vec3(0.96, 0.95, 1.0);
  vec3 tint = mix(film(thickness), vec3(1.0), 0.72);
  vec3 color = mix(pearl, tint, 0.45 + 0.4 * fold);
  // The rainbow itself, thin and clearer, only where the fold is steepest.
  vec3 rim = mix(film(thickness + 0.25), vec3(1.0), 0.5);
  color = mix(color, rim, 0.3 * smoothstep(0.6, 1.0, fold));
  // A soft white sheen where the shape turns over.
  color += 0.18 * exp(-pow((d - 0.5) * 6.0, 2.0));
  // Fine glossy veins where the streaks crowd together.
  color += 0.14 * smoothstep(0.62, 0.72, marble) * smoothstep(0.15, 0.5, d);

  // Mercury (user, 2026-11-18): the liquid as a surface with a fine grain
  // running in it, catching two lights in small sharp glints.
  vec2 grain = vec2(fbm(p * 26.0 + current * 4.0 + vec2(time * 0.12, 0.0)),
                    fbm(p * 26.0 + vec2(3.1, 7.7) - current * 4.0)) - 0.5;
  vec3 normal = normalize(vec3(-slope * 12.0 + grain * 1.1, 1.0));
  float body = smoothstep(0.08, 0.35, d);
  // Hard-edged, as light lies on liquid metal, not a soft bloom.
  float glint = smoothstep(0.94, 0.975, dot(normal, normalize(vec3(-0.35, 0.55, 1.0)))) +
                0.7 * smoothstep(0.955, 0.985, dot(normal, normalize(vec3(0.5, -0.3, 1.0))));
  glint *= body;
  color += 0.1 * (grain.x + grain.y) * body;
  color += vec3(0.85) * glint;

  // Thinner and thicker in places, so the liquid never lies flat.
  float alpha = smoothstep(0.0, 0.6, d) * (0.6 + 0.35 * marble);
  alpha = max(alpha, min(1.0, glint) * 0.9);
  gl_FragColor = vec4(min(color, 1.0) * alpha, alpha);
}
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

export function createSheen(canvas) {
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
  gl.uniform2f(gl.getUniformLocation(program, 'texel'), 1 / MASK, 1 / MASK);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = MASK;
  maskCanvas.height = MASK;
  const mask = maskCanvas.getContext('2d');

  return {
    mask,

    resize() {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * SCALE));
      canvas.height = Math.max(1, Math.round(rect.height * SCALE));
    },

    // Clears the mask and maps it onto a screen `width` × `height` CSS pixels.
    begin(width, height) {
      mask.setTransform(1, 0, 0, 1, 0, 0);
      mask.clearRect(0, 0, MASK, MASK);
      mask.setTransform(MASK / Math.max(1, width), 0, 0, MASK / Math.max(1, height), 0, 0);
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
