/** A triangle that covers the whole target. `v_position` goes from -1 to 1 on both axes. */
const WHOLE_SCREEN = `#version 300 es
out vec2 v_position;
void main() {
  v_position = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  gl_Position = vec4(v_position, 0.0, 1.0);
}`

/** Milliseconds between two looks at the graphics card while it prepares the programs. */
const LOOK_AGAIN_MS = 60

/**
 * True when all the programs can draw. Otherwise the map is drawn again a little later: it stays usable while the
 * graphics card works, which takes seconds on a small computer.
 */
export function allReady(programs: ShaderProgram[], map: { triggerRepaint(): void }): boolean {
  const ready = programs.every((program) => program.ready)
  if (!ready) setTimeout(() => map.triggerRepaint(), LOOK_AGAIN_MS)
  return ready
}

/** Program of the graphics card, for the layers that draw themselves in the map. Covers the whole target by default. */
export class ShaderProgram {
  private readonly program: WebGLProgram
  private readonly vertexArray: WebGLVertexArrayObject
  private readonly locations = new Map<string, WebGLUniformLocation | null>()
  private checked = false

  constructor(
    private readonly gl: WebGL2RenderingContext,
    fragmentShader: string,
    vertexShader = WHOLE_SCREEN,
  ) {
    this.program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertexShader],
      [gl.FRAGMENT_SHADER, fragmentShader],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(this.program, shader)
    }
    gl.linkProgram(this.program)
    // Empty on purpose: the vertex shader only needs the number of the vertex.
    this.vertexArray = gl.createVertexArray()
  }

  /** False while the graphics card prepares the program. Any other question before that would freeze the page. */
  get ready(): boolean {
    if (this.checked) return true
    const { gl, program } = this
    const progress = gl.getExtension('KHR_parallel_shader_compile')
    if (progress && !gl.getProgramParameter(program, progress.COMPLETION_STATUS_KHR)) return false
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader))
      throw new Error(`Shader refusé : ${[gl.getProgramInfoLog(program), ...(logs ?? [])].join(' ')}`)
    }
    this.checked = true
    return true
  }

  use() {
    this.gl.useProgram(this.program)
  }

  at(name: string): WebGLUniformLocation | null {
    if (!this.locations.has(name)) this.locations.set(name, this.gl.getUniformLocation(this.program, name))
    return this.locations.get(name)!
  }

  /** Binds a texture to a unit and gives it to the shader. */
  texture(name: string, unit: number, target: GLenum, texture: WebGLTexture) {
    const { gl } = this
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(target, texture)
    gl.uniform1i(this.at(name), unit)
  }

  /** Covers the target. */
  draw() {
    const { gl } = this
    ignoreDepth(gl)
    gl.bindVertexArray(this.vertexArray)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindVertexArray(null)
  }
}

/** The order of the layers decides what is in front, not the depth. */
export function ignoreDepth(gl: WebGL2RenderingContext) {
  gl.disable(gl.DEPTH_TEST)
  gl.disable(gl.STENCIL_TEST)
  gl.disable(gl.CULL_FACE)
}

/** Image kept by the graphics card, in which a layer draws before it is put on the map. */
export class RenderTarget {
  readonly texture: WebGLTexture
  private readonly framebuffer: WebGLFramebuffer
  width = 0
  height = 0

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.texture = createTexture(gl, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE)
    this.framebuffer = gl.createFramebuffer()
  }

  /** Starts drawing in the image. Returns true when its size changed: it is then empty. */
  begin(width: number, height: number): boolean {
    const { gl } = this
    const resized = width !== this.width || height !== this.height
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer)
    if (resized) {
      this.width = width
      this.height = height
      gl.bindTexture(gl.TEXTURE_2D, this.texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0)
    }
    gl.viewport(0, 0, width, height)
    gl.colorMask(true, true, true, true)
    return resized
  }

  end() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null)
  }
}

export function createTexture(gl: WebGL2RenderingContext, target: GLenum, filter: GLenum, wrap: GLenum): WebGLTexture {
  const texture = gl.createTexture()
  gl.bindTexture(target, texture)
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(target, axis, wrap)
  return texture
}
