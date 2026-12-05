/*
 * A cube's six faces laid out in one picture, so each face can carry its own
 * piece of interface: three across and two down, every face a square —
 *
 *   front | right  | back
 *   left  | top    | bottom
 *
 * The template to draw them in is docs/cube-faces/template.png. NET_GLSL is
 * the shader side shared by lib/aiCube.js and lib/aiBeads.js: given where a
 * point lies on its face (0–1 each way, top left at 0) and the face's normal
 * in the cube's own frame, where to read it in the laid-out picture.
 */

export const NET_GLSL = `
vec2 netCell(vec2 f, vec3 n) {
  vec3 a = abs(n);
  float index;
  if (a.z >= a.x && a.z >= a.y) {
    index = n.z > 0.0 ? 0.0 : 2.0;
  } else if (a.x >= a.y) {
    index = n.x > 0.0 ? 1.0 : 3.0;
  } else {
    index = n.y > 0.0 ? 4.0 : 5.0;
  }
  return (vec2(mod(index, 3.0), floor(index / 3.0)) + f) / vec2(3.0, 2.0);
}
`;
