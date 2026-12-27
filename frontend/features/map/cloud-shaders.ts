import { NOISE_SIZE, NOISE_STATISTICS } from './cloud-noise'

/** Share of the opacity left on a flat map, which must stay readable through the clouds. */
export const FLAT_OPACITY = { forecast: 0.58, observed: 0.56 }

/** What every shader of the clouds needs: the camera, the area covered and the terrain. */
const VIEW = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform mat4 u_inverse;
uniform vec3 u_eye;
uniform vec4 u_area;
/** 0 on a flat map, 1 when it is tilted. */
uniform float u_tilt;
uniform sampler2D u_ground;
uniform float u_ground_scale;
uniform vec3 u_sun;
uniform vec3 u_sunlight;
uniform vec3 u_skylight;
in vec2 v_position;
out vec4 result;

vec2 inArea(vec3 p) {
  return (p.xy - u_area.xy) / (u_area.zw - u_area.xy);
}

/** Height of the terrain. Zero when the map is flat. */
float groundAt(vec3 p) {
  vec2 uv = inArea(p);
  if (u_ground_scale == 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
  return textureLod(u_ground, vec2(uv.x, 1.0 - uv.y), 0.0).r * u_ground_scale;
}

/** Distance to the ground along the line of sight. */
float groundDistance(vec3 direction, float limit) {
  float sea = direction.z < 0.0 ? -u_eye.z / direction.z : limit;
  if (u_ground_scale == 0.0) return min(limit, sea);
  float highest = 5000.0 * u_ground_scale;
  float from = direction.z < 0.0 ? max(0.0, (highest - u_eye.z) / direction.z) : 0.0;
  float to = min(limit, sea);
  const int STEPS = 48;
  float above = 1.0;
  float before = from;
  for (int i = 1; i <= STEPS; i++) {
    float t = mix(from, to, float(i) / float(STEPS));
    vec3 p = u_eye + direction * t;
    float gap = p.z - groundAt(p);
    if (gap <= 0.0) return mix(before, t, above / (above - gap));
    above = gap;
    before = t;
  }
  return to;
}

/** Mean height of the relief on the screen. */
float landHeight() {
  vec4 mean = u_ground_scale > 0.0 ? textureLod(u_ground, vec2(0.5), 20.0) : vec4(0.0);
  return mean.a > 0.0 ? max(0.0, mean.r / mean.a) * u_ground_scale : 0.0;
}

/** Part of the line of sight inside a layer of air, over the area covered: its first and last distances. */
vec2 crossing(vec3 direction, float bottom, float top) {
  vec3 inverse = 1.0 / (direction + vec3(equal(direction, vec3(0.0))) * 1e-6);
  vec3 low = (vec3(u_area.xy, bottom) - u_eye) * inverse;
  vec3 high = (vec3(u_area.zw, top) - u_eye) * inverse;
  vec3 entries = min(low, high);
  vec3 exits = max(low, high);
  return vec2(max(max(entries.x, entries.y), max(entries.z, 0.0)), min(min(exits.x, exits.y), exits.z));
}

/** Different for each pixel: turns the steps of the sampling into a fine grain. */
float jitter() {
  return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
}

`

/**
 * Clouds of the forecast: the cover is known, their shape is not, so it comes from a pattern.
 * Follows the line of sight of each pixel through a layer of cloud, and adds up the light the cloud sends back.
 * Lengths are in pixels of the map, from its centre: x to the east, y to the south, z up.
 */
export const FORECAST_SHADER = `${VIEW}
uniform float u_pixel_angle;
uniform float u_lift;
uniform float u_thickness;
uniform float u_optical_depth;
uniform float u_softness;
uniform sampler2D u_cover;
uniform sampler3D u_noise;
uniform mat2 u_pattern[2];
uniform vec3 u_shift[2];
uniform float u_pattern_blend;

const vec2 MEAN = vec2(${NOISE_STATISTICS.mean.join(', ')});
const vec2 DEVIATION = vec2(${NOISE_STATISTICS.deviation.join(', ')});

/** Height of the base of the clouds, and their thickness. */
float base;
float depth;
/** Width of one pixel at the distance reached along the line of sight. */
float footprint = 1.0;
/** Hollows (0) and bumps (1) of the last cloud sampled. */
float relief = 0.0;

float coverAt(vec3 p) {
  return texture(u_cover, inArea(p)).r;
}

float patternAt(vec3 p, int size, float detail) {
  vec3 q = vec3(u_pattern[size] * p.xy, p.z * u_pattern[size][0][0] * 1.6) + u_shift[size];
  // Far away, a coarser copy of the pattern keeps it from flickering.
  float blur = log2(footprint * length(u_pattern[size][0]) * ${NOISE_SIZE.toFixed(1)});
  float billows = (textureLod(u_noise, q, max(blur, 1.0 - detail)).r - MEAN.x) / DEVIATION.x;
  if (detail == 0.0) return billows;
  float edges = (textureLod(u_noise, q * 4.0, blur + 2.0).g - MEAN.y) / DEVIATION.y;
  return billows * 0.94 + edges * 0.34;
}

/** Between 0 and 1, every value as frequent as the others: a threshold on it is a share of the sky. */
float shareAt(vec3 p, float detail) {
  float near = u_pattern_blend;
  float value = 0.0;
  if (near < 1.0) value += (1.0 - near) * patternAt(p, 0, detail);
  if (near > 0.0) value += near * patternAt(p, 1, detail);
  return 1.0 / (1.0 + exp(-1.7 * value / length(vec2(near, 1.0 - near))));
}

/** Flat under, bumpy on top: the higher in the layer, the fewer places the cloud reaches. */
float densityAt(vec3 p, float cover, float detail) {
  float height = (p.z - base) / depth;
  if (height < 0.0 || height > 1.0 || cover < 0.01) return 0.0;
  float reach = cover * (1.0 - 0.85 * height * height);
  // The middle of the soft edge is where the forecast puts the limit of the cloud. The last clouds are sharper:
  // a wide edge would draw the straight lines of the grid where the cover drops to zero.
  float edge = 0.5 * u_softness * min(1.0, 2.5 * cover);
  relief = shareAt(p, detail);
  return smoothstep(-edge, edge, relief - 1.0 + reach) * smoothstep(0.0, 0.12, height);
}

void main() {
  // Forecasts count from the ground: clouds rise with the mean height of the relief on the screen.
  float land = landHeight();
  // They stay under the eye, even right above the ground.
  float room = min(1.0, 0.55 * max(0.0, u_eye.z - land) / (u_lift + u_thickness));
  base = land + u_lift * room;
  depth = u_thickness * room;

  vec4 end = u_inverse * vec4(v_position, 1.0, 1.0);
  vec3 toEnd = end.xyz / end.w - u_eye;
  float limit = length(toEnd);
  vec3 direction = toEnd / limit;
  float ground = groundDistance(direction, limit);

  // Part of the line inside the layer, over the area covered by the forecast.
  vec2 inside = crossing(direction, base, base + depth);
  float entry = inside.x;
  float exit = min(inside.y, ground);

  vec3 light = vec3(0.0);
  float through = 1.0;
  float extinction = u_optical_depth / depth;
  if (exit > entry) {
    float steps = clamp(ceil((exit - entry) / depth * 12.0), 12.0, 40.0);
    float stride = (exit - entry) / steps;
    float grain = jitter();
    float toSun = depth * 0.32;
    for (float i = 0.0; i < steps && through > 0.02; i++) {
      float t = entry + (i + grain) * stride;
      vec3 p = u_eye + direction * t;
      footprint = t * u_pixel_angle;
      // Nothing right in front of the eye: a cloud would hide the whole map.
      float density = densityAt(p, coverAt(p), 1.0) * smoothstep(40.0, 260.0, t);
      if (density <= 0.0) continue;

      float hollow = 1.0 - relief;
      float cover = coverAt(p);
      float shade = 0.0;
      for (float k = 0.5; k < 3.0; k++) shade += densityAt(p + u_sun * toSun * k, cover, 0.0) * toSun * extinction;
      // Light bounces inside a cloud: even its shaded parts receive some.
      float sun = 0.65 * exp(-0.7 * shade) + 0.35 * exp(-0.12 * shade);
      float height = (p.z - base) / depth;
      vec3 color = (u_sunlight * sun + u_skylight * (0.7 + 0.3 * height)) * (1.0 - 0.22 * hollow * hollow);
      color = mix(u_sunlight + u_skylight, color, 0.4 + 0.6 * u_tilt);
      float kept = exp(-density * extinction * stride);
      light += through * (1.0 - kept) * color;
      through *= kept;
    }
  }

  // Shadow on the ground: what the cloud puts between this place and the sun.
  float shadow = 0.0;
  if (ground < limit) {
    vec3 p = u_eye + direction * ground;
    footprint = ground * u_pixel_angle;
    float climb = base + 0.3 * depth - p.z;
    if (climb > 0.0) {
      vec3 under = p + u_sun * climb / u_sun.z;
      shadow = densityAt(under, coverAt(under), 0.0) * (1.0 - exp(-0.35 * u_optical_depth)) * (0.06 + 0.18 * u_tilt);
    }
  }
  float alpha = 1.0 - through;
  result = vec4(light + through * shadow * vec3(0.04, 0.07, 0.14), alpha + through * shadow);
}`

/**
 * Clouds seen by the satellite: cover, brightness and height all come from its images. Nothing is invented but
 * their thickness, which cannot be seen from above.
 */
export const OBSERVED_SHADER = `${VIEW}
const float FLAT_OPACITY = ${FLAT_OPACITY.observed};
/** Cover of the low, middle and high clouds, then their brightness. */
uniform sampler2D u_sky;
uniform sampler2D u_tops;
/** Which of the three covers is drawn. */
uniform vec3 u_level;
/** Heights between which the tops of this level are, and the greatest one the image can hold, in metres. */
uniform vec3 u_band;
/** Thickness of the clouds, in metres. */
uniform float u_thickness;
/** Pixels for one metre of height. */
uniform float u_rise;

vec3 lit(float brightness) {
  // Above white, a thick cloud would lose its colour and a thin one would keep it.
  return brightness * min(vec3(1.0), mix(vec3(1.0), u_sunlight + u_skylight, 0.5));
}

void main() {
  vec4 end = u_inverse * vec4(v_position, 1.0, 1.0);
  vec3 toEnd = end.xyz / end.w - u_eye;
  float limit = length(toEnd);
  vec3 direction = toEnd / limit;
  float ground = groundDistance(direction, limit);
  result = vec4(0.0);

  // On a flat map, each cloud is right above its place.
  if (u_tilt == 0.0) {
    vec2 uv = inArea(u_eye + direction * ground);
    if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return;
    vec4 sky = texture(u_sky, uv);
    float cloud = min(1.0, sky.r + sky.g + sky.b);
    float share = dot(sky.rgb, u_level) / max(0.001, sky.r + sky.g + sky.b);
    // The thinner the cloud, the darker in the photo: it lets the map through.
    float cover = cloud * smoothstep(0.42, 0.98, sky.a) * FLAT_OPACITY;
    // Two levels that share a cloud hide as much together as one alone.
    float part = (1.0 - pow(1.0 - cover, share)) / FLAT_OPACITY;
    result = vec4(lit(1.0) * part, part);
    return;
  }

  // Heights are measured from the sea. All the levels shrink together to stay under the eye.
  float rise = u_rise * min(1.0, 0.7 * u_eye.z / (14000.0 * u_rise));
  float depth = u_thickness * rise;
  vec2 inside = crossing(direction, max(0.0, u_band.x * rise - depth), u_band.y * rise);
  float exit = min(inside.y, ground);
  if (exit <= inside.x) return;

  float steps = clamp(ceil((exit - inside.x) / depth * 6.0), 16.0, 56.0);
  float stride = (exit - inside.x) / steps;
  float grain = jitter();
  vec3 light = vec3(0.0);
  float through = 1.0;
  for (float i = 0.0; i < steps && through > 0.02; i++) {
    float t = inside.x + (i + grain) * stride;
    vec3 p = u_eye + direction * t;
    vec2 uv = inArea(p);
    vec4 sky = texture(u_sky, uv);
    float cover = dot(sky.rgb, u_level);
    if (cover < 0.01) continue;
    float cloud = sky.r + sky.g + sky.b;
    float top = clamp(texture(u_tops, uv).r * u_band.z, u_band.x, u_band.y) * rise;
    float under = (top - p.z) / depth;
    if (under < 0.0 || under > 1.0) continue;
    // Seen from right above, the whole thickness hides as much as in the photo.
    float density = -log(1.0 - 0.985 * min(1.0, cloud)) * (cover / cloud) * smoothstep(0.0, 0.25, under) * smoothstep(1.0, 0.6, under) * 1.5;
    float kept = exp(-density * stride / depth);
    light += through * (1.0 - kept) * lit(sky.a) * mix(1.0, 0.74, under);
    through *= kept;
  }
  result = vec4(light, 1.0 - through);
}`

/** Puts the clouds on the map, slightly softened: this hides the grain left by the sampling. */
export const COMPOSE_SHADER = `#version 300 es
precision mediump float;
uniform sampler2D u_clouds;
uniform vec2 u_texel;
uniform float u_opacity;
in vec2 v_position;
out vec4 result;
void main() {
  vec2 uv = v_position * 0.5 + 0.5;
  result = 0.25 * u_opacity * (
    texture(u_clouds, uv + u_texel * vec2(-0.75, -0.25)) + texture(u_clouds, uv + u_texel * vec2(0.25, -0.75)) +
    texture(u_clouds, uv + u_texel * vec2(0.75, 0.25)) + texture(u_clouds, uv + u_texel * vec2(-0.25, 0.75)));
}`
