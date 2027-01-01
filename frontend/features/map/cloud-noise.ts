import { ShaderProgram, createTexture } from './shader-program'

export const NOISE_SIZE = 64

/** One term of a pattern: cells across the tile, seed, then weight in the red and in the green. */
type Term = [period: number, seed: number, red: number, green: number]

/** Added to the place first, along each axis, so that the clouds stretch and curl instead of lining up. */
const BENDS: [period: number, seed: number, weight: number][] = [
  [3, 11, 0.16],
  [3, 12, 0.16],
  [3, 13, 0.16],
  [8, 14, 0.05],
  [8, 15, 0.05],
  [8, 16, 0.05],
]
const GRADIENTS: Term[] = [
  [2, 1, 0.75, 0],
  [4, 2, 0.525, 0],
  [9, 3, 0.3375, 0],
  [18, 17, 0.1875, 0],
  [3, 7, 0, 0.5],
  [7, 8, 0, 0.35],
  [15, 9, 0, 0.2],
]
const CELLS: Term[] = [
  [4, 4, 0.144, 0],
  [9, 5, 0.0672, 0],
  [18, 6, 0.0288, 0],
  [6, 10, 0, 0.18],
]
const START = [0.38, 0.5 - 0.18 * 0.5]

/**
 * Two tileable patterns that give clouds their shape: red for the billows, green for the ragged edges.
 * Each is a sum of round cells and soft gradients, at three sizes.
 * The ends of the loops are uniforms on purpose. With constants, Windows unrolls them into hundreds of copies, and
 * takes seconds to prepare the shader.
 */
const NOISE_SHADER = `#version 300 es
precision highp float;
precision highp int;
uniform float u_slice;
uniform int u_corners;
uniform int u_neighbours;
uniform ivec3 u_counts;
uniform vec3 u_bends[${BENDS.length}];
uniform vec4 u_gradients[${GRADIENTS.length}];
uniform vec4 u_cells[${CELLS.length}];
in vec2 v_position;
out vec4 result;

vec3 random(ivec3 cell, int period, uint seed) {
  uvec3 v = uvec3((cell % period + period) % period) + seed * uvec3(17u, 59u, 83u);
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.0;
}

float gradients(vec3 position, float period, float seed) {
  vec3 p = position * period;
  ivec3 cell = ivec3(floor(p));
  vec3 f = fract(p);
  vec3 blend = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float sum = 0.0;
  for (int i = 0; i < u_corners; i++) {
    ivec3 corner = ivec3(i & 1, (i >> 1) & 1, i >> 2);
    vec3 weight = mix(1.0 - blend, blend, vec3(corner));
    sum += weight.x * weight.y * weight.z
      * dot(random(cell + corner, int(period), uint(seed)) * 2.0 - 1.0, f - vec3(corner));
  }
  return sum;
}

float cells(vec3 position, float period, float seed) {
  vec3 p = position * period;
  ivec3 cell = ivec3(floor(p));
  vec3 f = fract(p);
  float nearest = 1.0;
  for (int i = 0; i < u_neighbours; i++) {
    ivec3 neighbour = ivec3(i % 3, (i / 3) % 3, i / 9) - 1;
    vec3 offset = vec3(neighbour) + random(cell + neighbour, int(period), uint(seed)) - f;
    nearest = min(nearest, dot(offset, offset));
  }
  return 1.0 - sqrt(nearest);
}

void main() {
  vec3 place = vec3(v_position * 0.5 + 0.5, u_slice);
  vec3 p = place;
  for (int i = 0; i < u_counts.x; i++) {
    vec3 bend = u_bends[i];
    p += bend.z * gradients(place, bend.x, bend.y) * vec3(equal(ivec3(i % 3), ivec3(0, 1, 2)));
  }
  vec2 sum = vec2(${START.join(', ')});
  for (int i = 0; i < u_counts.y; i++) sum += u_gradients[i].zw * gradients(p, u_gradients[i].x, u_gradients[i].y);
  for (int i = 0; i < u_counts.z; i++) sum += u_cells[i].zw * cells(p, u_cells[i].x, u_cells[i].y);
  result = vec4(sum, 0.0, 1.0);
}`

/** Measured on the texture: the layers rely on them so that 60 % of cover hides about 60 % of the ground. */
export const NOISE_STATISTICS = { mean: [0.497, 0.498], deviation: [0.185, 0.123] }

export const noiseProgram = (gl: WebGL2RenderingContext) => new ShaderProgram(gl, NOISE_SHADER)

/** Computed once by the graphics card, in a few milliseconds. */
export function drawCloudNoise(gl: WebGL2RenderingContext, program: ShaderProgram): WebGLTexture {
  const texture = createTexture(gl, gl.TEXTURE_3D, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT)
  gl.texStorage3D(gl.TEXTURE_3D, 1 + Math.log2(NOISE_SIZE), gl.RG8, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE)
  const framebuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.viewport(0, 0, NOISE_SIZE, NOISE_SIZE)
  gl.disable(gl.BLEND)
  program.use()
  gl.uniform1i(program.at('u_corners'), 8)
  gl.uniform1i(program.at('u_neighbours'), 27)
  gl.uniform3i(program.at('u_counts'), BENDS.length, GRADIENTS.length, CELLS.length)
  gl.uniform3fv(program.at('u_bends'), BENDS.flat())
  gl.uniform4fv(program.at('u_gradients'), GRADIENTS.flat())
  gl.uniform4fv(program.at('u_cells'), CELLS.flat())
  for (let slice = 0; slice < NOISE_SIZE; slice++) {
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, slice)
    gl.uniform1f(program.at('u_slice'), (slice + 0.5) / NOISE_SIZE)
    program.draw()
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.deleteFramebuffer(framebuffer)
  gl.bindTexture(gl.TEXTURE_3D, texture)
  gl.generateMipmap(gl.TEXTURE_3D)
  return texture
}
