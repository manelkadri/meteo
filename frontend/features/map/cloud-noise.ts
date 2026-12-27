import { ShaderProgram, createTexture } from './shader-program'

export const NOISE_SIZE = 64

/**
 * Two tileable patterns that give clouds their shape: red for the billows, green for the ragged edges.
 * Each is a sum of round cells and soft gradients, at three sizes.
 */
const NOISE_SHADER = `#version 300 es
precision highp float;
precision highp int;
uniform float u_slice;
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

float gradients(vec3 position, int period, uint seed) {
  vec3 p = position * float(period);
  ivec3 cell = ivec3(floor(p));
  vec3 f = fract(p);
  vec3 blend = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float corners[8];
  for (int i = 0; i < 8; i++) {
    ivec3 corner = ivec3(i & 1, (i >> 1) & 1, i >> 2);
    corners[i] = dot(random(cell + corner, period, seed) * 2.0 - 1.0, f - vec3(corner));
  }
  vec4 x = mix(vec4(corners[0], corners[2], corners[4], corners[6]),
               vec4(corners[1], corners[3], corners[5], corners[7]), blend.x);
  vec2 y = mix(x.xz, x.yw, blend.y);
  return mix(y.x, y.y, blend.z);
}

float cells(vec3 position, int period, uint seed) {
  vec3 p = position * float(period);
  ivec3 cell = ivec3(floor(p));
  vec3 f = fract(p);
  float nearest = 1.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 offset = vec3(x, y, z) + random(cell + ivec3(x, y, z), period, seed) - f;
    nearest = min(nearest, dot(offset, offset));
  }
  return 1.0 - sqrt(nearest);
}

void main() {
  vec3 p = vec3(v_position * 0.5 + 0.5, u_slice);
  // Bent, so that the clouds stretch and curl instead of lining up.
  p += 0.16 * vec3(gradients(p, 3, 11u), gradients(p, 3, 12u), gradients(p, 3, 13u))
     + 0.05 * vec3(gradients(p, 8, 14u), gradients(p, 8, 15u), gradients(p, 8, 16u));
  float soft = gradients(p, 2, 1u) + 0.7 * gradients(p, 4, 2u) + 0.45 * gradients(p, 9, 3u) + 0.25 * gradients(p, 18, 17u);
  float billows = 0.6 * cells(p, 4, 4u) + 0.28 * cells(p, 9, 5u) + 0.12 * cells(p, 18, 6u);
  float edges = 0.5 + 0.5 * gradients(p, 3, 7u) + 0.35 * gradients(p, 7, 8u) + 0.2 * gradients(p, 15, 9u) + 0.18 * (cells(p, 6, 10u) - 0.5);
  result = vec4(0.38 + 0.75 * soft + 0.24 * billows, edges, 0.0, 1.0);
}`

/** Measured on the texture: the layers rely on them so that 60 % of cover hides about 60 % of the ground. */
export const NOISE_STATISTICS = { mean: [0.497, 0.498], deviation: [0.185, 0.123] }

/** Computed once by the graphics card, in a few milliseconds. */
export function createCloudNoise(gl: WebGL2RenderingContext): WebGLTexture {
  const texture = createTexture(gl, gl.TEXTURE_3D, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT)
  gl.texStorage3D(gl.TEXTURE_3D, 1 + Math.log2(NOISE_SIZE), gl.RG8, NOISE_SIZE, NOISE_SIZE, NOISE_SIZE)
  const program = new ShaderProgram(gl, NOISE_SHADER)
  const framebuffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
  gl.viewport(0, 0, NOISE_SIZE, NOISE_SIZE)
  gl.disable(gl.BLEND)
  program.use()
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
