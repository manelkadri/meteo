import type { CustomLayerInterface, Map as MapLibreMap } from 'maplibre-gl'
import { sampleField, type WindField } from '@/frontend/domain/grid'
import { layersIn } from '@/frontend/domain/layers'
import { samplePalette } from '@/frontend/domain/palette'
import { mercatorX, mercatorY } from '@/frontend/domain/projection'
import type { BBox } from '@/shared/grid'
import type { Theme } from '@/shared/theme'
import { seenArea } from './seen-area'
import { RenderTarget, ShaderProgram, allReady, ignoreDepth } from './shader-program'

const MIN_PARTICLES = 140
const MAX_PARTICLES = 2200
/** Number of particles for a map of REFERENCE_AREA pixels at normal density. */
const BASE_PARTICLES = 1500
const REFERENCE_AREA = 700_000
/** Time is accelerated so that the movement reads as wind. */
const TIME_FACTOR = 2.3
const KM_PER_DEGREE = 111
const CALM_KMH = 0.4
/** Each frame draws the whole map again. Thirty a second look as smooth for trails, and leave the processor in peace. */
const FRAME_MS = 1000 / 30
const SCREEN_WAIT_MS = 10
/** Dense screens have more pixels than thin moving lines need, and drawing them all is slow. */
const MAX_PIXELS = 2_000_000

/** Trails stand out more and get thicker as the wind gets stronger. Widths in pixels. */
const CLASSES = 9
const colorsIn = (theme: Theme) =>
  Array.from({ length: CLASSES }, (_, index) =>
    samplePalette(layersIn(theme).wind.stops, index * 10 + 5).slice(0, 3),
  ).flat()
const COLORS: Record<Theme, number[]> = { light: colorsIn('light'), dark: colorsIn('dark') }
/** Around the lines, to read them on any ground. The colour is already multiplied by the opacity. */
const EDGES: Record<Theme, [number, number, number, number]> = {
  light: [0.55, 0.55, 0.55, 0.55],
  dark: [0.05, 0.05, 0.06, 0.6],
}
/** Share of a trail erased in one second at normal speed. */
const FADE_PER_SECOND = 0.995

/** One line per particle: from its previous position to the current one. */
const LINE_VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec4 a_line;
layout(location = 1) in float a_class;
uniform vec2 u_size;
uniform float u_edge;
uniform vec3 u_colors[${CLASSES}];
uniform vec4 u_edge_color;
out vec2 v_place;
flat out float v_length;
flat out float v_half;
flat out vec4 v_color;
void main() {
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  float end = float(gl_VertexID >> 1);
  v_length = distance(a_line.xy, a_line.zw);
  v_half = 0.6 + 0.1 * a_class + 0.5 * u_edge;
  v_color = u_edge > 0.0 ? u_edge_color : vec4(u_colors[int(a_class)] / 255.0, 1.0);
  vec2 along = (a_line.zw - a_line.xy) / v_length;
  float reach = v_half + 1.0;
  v_place = vec2(mix(-reach, v_length + reach, end), side * reach);
  vec2 position = a_line.xy + along * v_place.x + vec2(-along.y, along.x) * v_place.y;
  gl_Position = vec4(vec2(position.x, u_size.y - position.y) / u_size * 2.0 - 1.0, 0.0, 1.0);
}`

/**
 * Drawn twice: an edge for the grounds that are close to the colour of the line, then the line itself.
 * The edge has flat ends: a round one would cover the end of the previous segment.
 */
const LINE_SHADER = `#version 300 es
precision highp float;
uniform float u_edge;
uniform float u_ratio;
in vec2 v_place;
flat in float v_length;
flat in float v_half;
flat in vec4 v_color;
out vec4 result;
void main() {
  float beyond = max(max(-v_place.x, v_place.x - v_length), 0.0);
  float distance = u_edge > 0.0 ? max(abs(v_place.y) - v_half, beyond) : length(vec2(beyond, v_place.y)) - v_half;
  result = v_color * clamp(0.5 - distance * u_ratio, 0.0, 1.0);
}`
const EDGE_WIDTH = 1.6

/** Fades what is already drawn: this is what makes the trails. */
const FADE_SHADER = `#version 300 es
precision mediump float;
uniform float u_fade;
out vec4 result;
void main() {
  result = vec4(0.0, 0.0, 0.0, u_fade);
}`

const COMPOSE_SHADER = `#version 300 es
precision mediump float;
uniform sampler2D u_trails;
uniform float u_opacity;
in vec2 v_position;
out vec4 result;
void main() {
  vec4 trail = texture(u_trails, v_position * 0.5 + 0.5);
  // The fade never quite reaches zero: hide what is left of old trails.
  result = trail * u_opacity * smoothstep(0.03, 0.12, trail.a);
}`

/** Two positions, then the class of speed. */
const LINE_SIZE = 5

function createTools(gl: WebGL2RenderingContext) {
  const buffer = gl.createBuffer()
  const vertexArray = gl.createVertexArray()
  gl.bindVertexArray(vertexArray)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, MAX_PARTICLES * LINE_SIZE * 4, gl.DYNAMIC_DRAW)
  for (const [location, size, offset] of [[0, 4, 0], [1, 1, 16]]) {
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, LINE_SIZE * 4, offset)
    // One value per line, not per corner.
    gl.vertexAttribDivisor(location, 1)
  }
  gl.bindVertexArray(null)
  return {
    buffer,
    vertexArray,
    line: new ShaderProgram(gl, LINE_SHADER, LINE_VERTEX_SHADER),
    fade: new ShaderProgram(gl, FADE_SHADER),
    compose: new ShaderProgram(gl, COMPOSE_SHADER),
    target: new RenderTarget(gl),
  }
}

type WindTools = ReturnType<typeof createTools>

export interface WindState {
  /** Null while the wind of the chosen height is on its way. */
  wind: WindField | null
  /** Negative when the hour is missing. */
  timeIndex: number
  running: boolean
  speed: number
  density: number
  theme: Theme
}

/** Particles carried by the wind field. A layer of the map like the others: what is above it covers it. */
export class WindLayer implements CustomLayerInterface {
  readonly type = 'custom'
  opacity = 1

  private tools: WindTools | null = null
  private readonly lng = new Float64Array(MAX_PARTICLES)
  private readonly lat = new Float64Array(MAX_PARTICLES)
  private readonly x = new Float32Array(MAX_PARTICLES)
  private readonly y = new Float32Array(MAX_PARTICLES)
  /** Remaining life in seconds. */
  private readonly life = new Float32Array(MAX_PARTICLES)
  /** 1 when `x` and `y` hold the position of the previous frame. */
  private readonly drawn = new Uint8Array(MAX_PARTICLES)
  /** Lines of the frame: two positions and a class of speed for each. */
  private readonly lines = new Float32Array(MAX_PARTICLES * LINE_SIZE)

  private state: WindState = { wind: null, timeIndex: 0, running: false, speed: 1, density: 1, theme: 'light' }
  private count = 0
  private lastTime = 0
  private nextFrame: number | undefined
  private restart = true

  constructor(
    readonly id: string,
    private readonly map: MapLibreMap,
  ) {}

  onAdd(_map: MapLibreMap, gl: WebGL2RenderingContext) {
    this.tools = createTools(gl)
    this.map.on('move', this.requestRestart)
  }

  onRemove() {
    window.clearTimeout(this.nextFrame)
    this.map.off('move', this.requestRestart)
  }

  update(state: WindState) {
    const { wind, timeIndex, running, theme } = this.state
    const same =
      state.wind === wind && state.timeIndex === timeIndex && state.running === running && state.theme === theme
    if (!same) this.restart = true
    this.state = state
    this.map.triggerRepaint()
  }

  /** Draws the new piece of each trail in an image of the size of the map. */
  prerender(gl: WebGL2RenderingContext) {
    const { tools } = this
    const { clientWidth, clientHeight } = this.map.getCanvas()
    const { wind, theme } = this.state
    if (!this.ready || !wind || !tools || !clientWidth || !clientHeight) return
    if (!allReady([tools.line, tools.fade, tools.compose], this.map)) return
    const now = performance.now()
    const elapsed = Math.min(0.1, (now - this.lastTime) / 1000)
    this.lastTime = now

    const { target, fade, line } = tools
    const ratio = Math.min(window.devicePixelRatio, Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight)))
    if (target.begin(Math.round(clientWidth * ratio), Math.round(clientHeight * ratio))) this.restart = true
    gl.enable(gl.BLEND)
    gl.blendEquation(gl.FUNC_ADD)
    if (this.restart) {
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      this.drawn.fill(0)
      this.restart = false
    } else {
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA)
      fade.use()
      gl.uniform1f(fade.at('u_fade'), 1 - (1 - FADE_PER_SECOND) ** (elapsed * Math.max(0.5, this.state.speed)))
      fade.draw()
    }

    const count = this.advance(wind, elapsed, clientWidth, clientHeight)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    ignoreDepth(gl)
    line.use()
    gl.uniform2f(line.at('u_size'), clientWidth, clientHeight)
    gl.uniform1f(line.at('u_ratio'), ratio)
    gl.uniform3fv(line.at('u_colors'), COLORS[theme])
    gl.uniform4fv(line.at('u_edge_color'), EDGES[theme])
    gl.bindVertexArray(tools.vertexArray)
    gl.bindBuffer(gl.ARRAY_BUFFER, tools.buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lines, 0, count * LINE_SIZE)
    for (const edge of [EDGE_WIDTH, 0]) {
      gl.uniform1f(line.at('u_edge'), edge)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
    }
    gl.bindVertexArray(null)
    target.end()
  }

  render(gl: WebGL2RenderingContext) {
    if (!this.ready || !this.tools?.target.width) return
    const { compose, target } = this.tools
    compose.use()
    compose.texture('u_trails', 0, gl.TEXTURE_2D, target.texture)
    gl.uniform1f(compose.at('u_opacity'), this.opacity)
    compose.draw()
    // The trails never stop: ask for the next frame. The screen adds the end of its own wait, hence the margin.
    window.clearTimeout(this.nextFrame)
    const wait = FRAME_MS - (performance.now() - this.lastTime) - SCREEN_WAIT_MS
    this.nextFrame = window.setTimeout(() => this.map.triggerRepaint(), wait)
  }

  private get ready() {
    const { running, wind, timeIndex } = this.state
    return running && wind !== null && timeIndex >= 0
  }

  /** Trails are drawn in screen space: they are wiped as soon as the map moves. */
  private readonly requestRestart = () => {
    this.restart = true
  }

  /**
   * Gives the pixel of a place. On a flat map it is a simple scale: asking the library for thousands of places at each
   * frame is slower, but it is the only way with a relief.
   */
  private projection(area: BBox): (lng: number, lat: number) => { x: number; y: number } {
    const { map } = this
    if (map.getPitch() > 0 || map.getBearing() !== 0 || map.getTerrain()) return (lng, lat) => map.project([lng, lat])
    const [from, to] = [map.project([area.west, area.north]), map.project([area.east, area.south])]
    const [left, top] = [mercatorX(area.west), mercatorY(area.north)]
    const across = (to.x - from.x) / (mercatorX(area.east) - left)
    const down = (to.y - from.y) / (mercatorY(area.south) - top)
    return (lng, lat) => ({ x: from.x + (mercatorX(lng) - left) * across, y: from.y + (mercatorY(lat) - top) * down })
  }

  /** Moves the particles and fills `lines`. Returns the number of lines. */
  private advance(wind: WindField, elapsed: number, width: number, height: number): number {
    const { timeIndex, speed, density } = this.state
    const area = seenArea(this.map)
    const { west, south } = area
    const spanLng = area.east - west
    const spanLat = area.north - south
    const spawn = (i: number) => {
      this.lng[i] = west + Math.random() * spanLng
      this.lat[i] = south + Math.random() * spanLat
      this.life[i] = 0.9 + Math.random() * 1.9
      this.drawn[i] = 0
    }

    const target = BASE_PARTICLES * density * ((width * height) / REFERENCE_AREA)
    const count = Math.round(Math.max(MIN_PARTICLES, Math.min(MAX_PARTICLES, target)))
    for (let i = this.count; i < count; i++) spawn(i)
    this.count = count

    // Degrees per km/h during this frame: constant speed on screen whatever the zoom.
    const step = (TIME_FACTOR * 2 ** (6 - this.map.getZoom()) * speed * elapsed) / KM_PER_DEGREE
    const project = this.projection(area)
    let lines = 0
    for (let i = 0; i < count; i++) {
      this.life[i] -= elapsed
      const lng = this.lng[i]
      const lat = this.lat[i]
      const east = sampleField(wind.grid, wind.east, timeIndex, lng, lat)
      const north = sampleField(wind.grid, wind.north, timeIndex, lng, lat)
      const windSpeed = Math.hypot(east, north)
      const inView = lng >= west && lng <= west + spanLng && lat >= south && lat <= south + spanLat
      if (!inView || this.life[i] <= 0 || !(windSpeed >= CALM_KMH)) {
        spawn(i)
        continue
      }
      this.lng[i] = lng + (east * step) / Math.max(0.15, Math.cos((lat * Math.PI) / 180))
      this.lat[i] = lat + north * step
      const { x, y } = project(this.lng[i], this.lat[i])
      if (this.drawn[i]) {
        const length = Math.hypot(x - this.x[i], y - this.y[i])
        // Below a quarter of a pixel, wait for the next frame. Very long jumps are artefacts.
        if (length < 0.25) continue
        if (length < 90) {
          const speedClass = Math.min(CLASSES - 1, Math.floor(windSpeed / 10))
          this.lines.set([this.x[i], this.y[i], x, y, speedClass], lines++ * LINE_SIZE)
        }
      }
      this.x[i] = x
      this.y[i] = y
      this.drawn[i] = 1
    }
    return lines
  }
}
