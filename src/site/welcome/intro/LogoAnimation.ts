// Converted from (see LICENCE here):
//   vendor/osu/osu/osu.Game/Graphics/Sprites/LogoAnimation.cs (MIT)
//   vendor/osu/osu-resources/osu.Game.Resources/Shaders/sh_LogoAnimation.fs (osu!resources, CC BY-NC 4.0)
// Changes: drawn with WebGL 1. osu!'s logo-background and logo-highlight textures are osu!'s logo, so they are not
// used: makeSyntaxLogoTextures draws Syntax's S mark (public/favicon.svg) as outlines in the same encoding, where red
// is when a pixel appears (0 to 1 of the animation) and green is its alpha.

const VERTEX_SHADER = `
attribute vec2 m_Position;
attribute vec2 m_TexCoord;
varying vec2 v_TexCoord;
void main(void) {
  v_TexCoord = m_TexCoord;
  gl_Position = vec4(m_Position, 0.0, 1.0);
}`

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_TexCoord;
uniform sampler2D m_Texture;
uniform vec4 v_Colour;
uniform float progress;
void main(void) {
  vec4 texel = texture2D(m_Texture, v_TexCoord, -0.9);

  // progress information is stored in the red channel,
  // and alpha information is stored in the green channel.
  float current = texel.r;
  float alpha = texel.g;

  gl_FragColor = current < progress ? vec4(v_Colour.rgb, v_Colour.a * alpha) : vec4(0.0);
}`

/** The texture's size in pixels. A power of two, so WebGL 1 can mipmap it as osu! does. */
const TEXTURE_SIZE = 1024

// Syntax's S mark, from public/favicon.svg, in its 64 unit box: the rounded square and the S, each one closed outline.
const MARK_BOX = 64
const MARK_RADIUS = 14
type Point = readonly [number, number]

function arc(cx: number, cy: number, r: number, from: number, to: number): Point[] {
  const steps = Math.max(8, Math.ceil(Math.abs(to - from) / (Math.PI / 48)))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const
  })
}

/** The rounded square, clockwise from the middle of its top edge, as the osu! logo's ring starts from its top. */
function squareOutline(): Point[] {
  const r = MARK_RADIUS
  const e = MARK_BOX
  const h = Math.PI / 2
  return [
    [e / 2, 0],
    ...arc(e - r, r, r, -h, 0),
    ...arc(e - r, e - r, r, 0, h),
    ...arc(r, e - r, r, h, 2 * h),
    ...arc(r, r, r, 2 * h, 3 * h),
    [e / 2, 0],
  ]
}

/** "M43 19H27a9 9 0 0 0 0 18h10a4 4 0 0 1 0 8H20v6h17a10 10 0 0 0 0-20H27a3 3 0 0 1 0-6h16z" */
function sOutline(): Point[] {
  const h = Math.PI / 2
  return [
    [43, 19],
    ...arc(27, 28, 9, -h, -3 * h),
    ...arc(37, 41, 4, -h, h),
    [20, 45],
    [20, 51],
    ...arc(37, 41, 10, h, -h),
    ...arc(27, 28, 3, h, 3 * h),
    [43, 25],
    [43, 19],
  ]
}

/**
 * How osu!'s logo-highlight runs ahead of logo-background: for each step of the background's red value (0 to 255, in
 * 16s), the highlight's average red value at the same pixels, measured from the two osu!resources textures.
 */
const HIGHLIGHT_LEAD = [10, 11, 10, 15, 18, 26, 36, 45, 59, 87, 94, 137, 160, 186, 207, 215, 216]

function highlightRed(red: number): number {
  const step = Math.min(15, Math.floor(red / 16))
  const t = (red - step * 16) / 16
  return HIGHLIGHT_LEAD[step] + (HIGHLIGHT_LEAD[step + 1] - HIGHLIGHT_LEAD[step]) * t
}

/** Draws `outline` into `ctx` with red rising from `from` to `to` (0 to 255) along its length. */
function strokeProgress(ctx: CanvasRenderingContext2D, outline: Point[], from: number, to: number, map: (red: number) => number) {
  let total = 0
  for (let i = 1; i < outline.length; i++) total += Math.hypot(outline[i][0] - outline[i - 1][0], outline[i][1] - outline[i - 1][1])
  let along = 0
  for (let i = 1; i < outline.length; i++) {
    const [ax, ay] = outline[i - 1]
    const [bx, by] = outline[i]
    const length = Math.hypot(bx - ax, by - ay)
    const pieces = Math.max(1, Math.ceil(length / 0.25))
    for (let p = 0; p < pieces; p++) {
      const red = map(from + ((to - from) * (along + (length * (p + 0.5)) / pieces)) / total)
      ctx.strokeStyle = `rgb(${Math.round(red)}, 0, 0)`
      ctx.beginPath()
      ctx.moveTo(ax + ((bx - ax) * p) / pieces, ay + ((by - ay) * p) / pieces)
      ctx.lineTo(ax + ((bx - ax) * (p + 1)) / pieces, ay + ((by - ay) * (p + 1)) / pieces)
      ctx.stroke()
    }
    along += length
  }
}

/** Syntax's stand-ins for Intro/Triangles/logo-background and logo-highlight: the same outlines, the highlight earlier. */
export function makeSyntaxLogoTextures(): { background: ImageData; highlight: ImageData } {
  const make = (map: (red: number) => number): ImageData => {
    const progress = document.createElement('canvas')
    const alpha = document.createElement('canvas')
    progress.width = progress.height = alpha.width = alpha.height = TEXTURE_SIZE
    const p = progress.getContext('2d', { willReadFrequently: true })
    const a = alpha.getContext('2d', { willReadFrequently: true })
    if (!p || !a) throw new Error('No 2D canvas for the logo')

    // osu!'s logo fills its texture with about 5 pixels to spare; its lines are about 5.5 of 1295 pixels wide.
    const margin = 5
    const scale = (TEXTURE_SIZE - margin * 2) / MARK_BOX
    const line = (5.5 / 1295) * TEXTURE_SIZE
    for (const ctx of [p, a]) {
      ctx.setTransform(scale, 0, 0, scale, margin, margin)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
    }

    // Wider than the line, so its soft edges keep the right timing.
    p.lineWidth = (line + 4) / scale
    // As in osu!'s logo, the letters and the outer edge draw in together; the outer edge runs a little behind.
    strokeProgress(p, squareOutline(), 30, 242, map)
    strokeProgress(p, sOutline(), 4, 237, map)

    a.lineWidth = line / scale
    a.strokeStyle = '#fff'
    for (const outline of [squareOutline(), sOutline()]) {
      a.beginPath()
      outline.forEach(([x, y], i) => (i ? a.lineTo(x, y) : a.moveTo(x, y)))
      a.closePath()
      a.stroke()
    }

    const red = p.getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE).data
    const out = a.getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE)
    const data = out.data
    for (let i = 0; i < data.length; i += 4) {
      data[i + 1] = data[i + 3]
      data[i] = red[i]
      data[i + 2] = 0
      data[i + 3] = 255
    }
    return out
  }
  return { background: make(red => red), highlight: make(highlightRed) }
}

export interface LogoAnimationDraw {
  progress: number
  /** The colour multiplied in, as osu! sets Colour on each LogoAnimation. */
  colour: readonly [number, number, number, number]
}

/** The two LogoAnimation sprites of IntroTriangles' LazerLogo, drawn into one WebGL canvas. */
export class LogoAnimationRenderer {
  private readonly gl: WebGLRenderingContext
  private readonly program: WebGLProgram
  private readonly textures: { highlight: WebGLTexture; background: WebGLTexture }
  private readonly position: WebGLBuffer

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: true, premultipliedAlpha: false })
    if (!gl) throw new Error('No WebGL for the logo')
    this.gl = gl
    this.program = linkProgram(gl)
    const { background, highlight } = makeSyntaxLogoTextures()
    this.textures = { highlight: upload(gl, highlight), background: upload(gl, background) }
    const position = gl.createBuffer()
    if (!position) throw new Error('No WebGL buffer for the logo')
    this.position = position
  }

  /**
   * Clears to black and draws the highlight, then the background over it, as a square `size` device pixels wide at
   * the canvas centre.
   */
  draw(size: number, layers: { highlight: LogoAnimationDraw; background: LogoAnimationDraw } | null): void {
    const { gl, canvas } = this
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!layers || size <= 0) return

    const w = size / canvas.width
    const h = size / canvas.height
    // x, y, u, v for a triangle strip.
    const quad = new Float32Array([-w, h, 0, 0, w, h, 1, 0, -w, -h, 0, 1, w, -h, 1, 1])
    gl.useProgram(this.program)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.position)
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STREAM_DRAW)
    const positionAttribute = gl.getAttribLocation(this.program, 'm_Position')
    const texCoordAttribute = gl.getAttribLocation(this.program, 'm_TexCoord')
    gl.enableVertexAttribArray(positionAttribute)
    gl.vertexAttribPointer(positionAttribute, 2, gl.FLOAT, false, 16, 0)
    gl.enableVertexAttribArray(texCoordAttribute)
    gl.vertexAttribPointer(texCoordAttribute, 2, gl.FLOAT, false, 16, 8)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

    for (const name of ['highlight', 'background'] as const) {
      const layer = layers[name]
      gl.bindTexture(gl.TEXTURE_2D, this.textures[name])
      gl.uniform1i(gl.getUniformLocation(this.program, 'm_Texture'), 0)
      gl.uniform1f(gl.getUniformLocation(this.program, 'progress'), layer.progress)
      gl.uniform4f(gl.getUniformLocation(this.program, 'v_Colour'), ...layer.colour)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('No WebGL shader for the logo')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed')
  return shader
}

function linkProgram(gl: WebGLRenderingContext): WebGLProgram {
  const program = gl.createProgram()
  if (!program) throw new Error('No WebGL program for the logo')
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER))
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Link failed')
  return program
}

function upload(gl: WebGLRenderingContext, image: ImageData): WebGLTexture {
  const texture = gl.createTexture()
  if (!texture) throw new Error('No WebGL texture for the logo')
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return texture
}
