import {
  BackSide,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  Shape,
  ShapeGeometry,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { SemaTailName } from '../bloub/semicolon'
import { SKINS } from '../pixel/shade'
import { PIVOT, spineFor } from '../pixel/tail'
import { FinishProps } from './finishProps'
import { SemaPlayer } from './player'
import type { Pose } from './moves'

/**
 * Sema in three.js: a round head (the dot of the semicolon) over its comma, with a face on the head, lit by one key
 * light in Sema's own colour steps, outlined like the pixel Sema, standing over a soft contact shadow.
 *
 * World units are head radii. The ground is y = 0. At rest the comma's lowest point floats 0.3 above the ground.
 */

export type LightSide = 'left' | 'right' | 'top'

export interface SemaSceneOptions {
  /** Canvas size in CSS pixels. */
  width: number
  height: number
  /** Sema's own height in CSS pixels, from the top of the head to the ground. */
  semaHeight: number
  /** Where the ground sits, as a fraction of the canvas height from its bottom. */
  ground?: number
  tail?: SemaTailName
  light?: LightSide
  dark?: boolean
}

/** Sema from the ground to the top of the head, in head radii. */
export const SEMA_WORLD_HEIGHT = 4.4
const FLOAT = 0.22
/** The comma's dot hangs this far below the head's centre, as in the pixel Sema (head radius 100 there). */
const DOT_BELOW_HEAD = (PIVOT - 29) / 100
/** Head centre above the comma's lowest point: the dot's hang plus the hook below it. */
const HEAD_ABOVE_TAIL_BOTTOM = DOT_BELOW_HEAD + 1.05
/** The comma leans a little, as the pixel Sema's does at rest. */
const TAIL_LEAN = -0.1
/** Spins and squash turn about the middle of the semicolon. */
const BODY_PIVOT = 1.9

const KEY_DIRS: Record<LightSide, Vector3> = {
  left: new Vector3(-0.5, 0.66, 0.68).normalize(),
  right: new Vector3(0.5, 0.66, 0.68).normalize(),
  top: new Vector3(0, 0.92, 0.4).normalize(),
}

const SKIN = SKINS.blueberry!

const TOON_VERTEX = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`

// The same light as the pixel Sema (pixel/shade.ts): a wrapped key light cut into the skin's six steps, a hard shine
// and a rim on the far edge. The steps are anti-aliased over one screen pixel and no more, so they stay few and hard.
const TOON_FRAGMENT = /* glsl */ `
uniform vec3 uRamp[6];
uniform vec3 uKey;
uniform vec3 uRimDir;
uniform vec3 uRim;
uniform vec3 uSpec;
uniform vec3 uGlowColor;
uniform float uGlow;
varying vec3 vN;
varying vec3 vV;
float step2(float v, float e) { float w = fwidth(v) * 0.75; return smoothstep(e - w, e + w, v); }
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vV);
  float d = dot(N, uKey);
  float key = pow(clamp((d + 0.28) / 1.28, 0.0, 1.0), 1.25);
  float light = key * 0.88 + (0.5 + 0.5 * N.y) * 0.12;
  vec3 c = uRamp[0];
  c = mix(c, uRamp[1], step2(light, 0.05));
  c = mix(c, uRamp[2], step2(light, 0.155));
  c = mix(c, uRamp[3], step2(light, 0.29));
  c = mix(c, uRamp[4], step2(light, 0.68));
  c = mix(c, uRamp[5], step2(light, 0.885));
  float edge = 1.0 - max(dot(N, V), 0.0);
  c = mix(c, uRim, step2(edge, 0.74) * (1.0 - step2(d, 0.12)) * step2(dot(N, uRimDir), 0.5));
  float shine = pow(max(dot(N, normalize(uKey + V)), 0.0), 70.0);
  c = mix(c, uSpec, step2(shine, 0.52));
  c = mix(c, uGlowColor, uGlow * (0.18 + 0.4 * edge));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`

const OUTLINE_VERTEX = /* glsl */ `
uniform float uWidth;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uWidth, 1.0);
}`
const OUTLINE_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
}`

const SHADOW_FRAGMENT = /* glsl */ `
uniform float uCore;
uniform float uSoft;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = dot(p, p);
  // A tight dark core where Sema nearly touches the ground, inside a wide soft penumbra.
  float a = uCore * exp(-r2 * 9.0) + uSoft * exp(-r2 * 3.2) * (1.0 - smoothstep(0.8, 1.0, r2));
  gl_FragColor = vec4(uColor, a);
}`
const UV_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

function toonMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: TOON_VERTEX,
    fragmentShader: TOON_FRAGMENT,
    uniforms: {
      uRamp: { value: SKIN.ramp.map(hex => new Color(hex)) },
      uKey: { value: KEY_DIRS.left.clone() },
      uRimDir: { value: new Vector3(0.86, 0.1, -0.28).normalize() },
      uRim: { value: new Color(SKIN.rim) },
      uSpec: { value: new Color(SKIN.spec) },
      uGlowColor: { value: new Color('#dff3ff') },
      uGlow: { value: 0 },
    },
  })
}

/** A back-facing shell pushed out along smoothed normals: the dark outline. */
function outlineOf(geometry: BufferGeometry, material: ShaderMaterial): Mesh {
  const hull = geometry.clone()
  hull.deleteAttribute('normal')
  hull.deleteAttribute('uv')
  const merged = mergeVertices(hull, 1e-4)
  merged.computeVertexNormals()
  return new Mesh(merged, material)
}

/**
 * The comma: the pixel Sema's own spine (pixel/tail.ts), a full round dot flowing into a tapering hook, swept as a round
 * tube whose thickness follows the spine. Round caps close both ends. Origin at the dot's centre, in head radii.
 */
function commaGeometry(tail: SemaTailName): BufferGeometry {
  const spine = spineFor(tail)
  const top = spine[0]!
  const centre = (k: { x: number; y: number; z: number }) => new Vector3((k.x - top.x) / 100, -(k.y - top.y) / 100, (k.z - top.z) / 100)
  const path = new CatmullRomCurve3(spine.map(centre), false, 'centripetal')
  const radiusAt = (u: number) => {
    const at = u * (spine.length - 1)
    const i = Math.min(spine.length - 2, Math.floor(at))
    return (spine[i]!.r + (spine[i + 1]!.r - spine[i]!.r) * (at - i)) / 100
  }
  const SEGMENTS = 72
  const RADIAL = 32
  const CAP = 10
  // Rings along the spine, then a round cap at each end that closes it to a point.
  const rings: { at: Vector3; r: number; tangent: Vector3 }[] = []
  const t0 = path.getTangentAt(0)
  const r0 = radiusAt(0)
  for (let i = CAP; i > 0; i--) {
    const a = (i / CAP) * (Math.PI / 2)
    rings.push({ at: path.getPointAt(0).addScaledVector(t0, -r0 * Math.sin(a)), r: r0 * Math.cos(a), tangent: t0 })
  }
  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS
    rings.push({ at: path.getPointAt(u), r: radiusAt(u), tangent: path.getTangentAt(u) })
  }
  const t1 = path.getTangentAt(1)
  const r1 = radiusAt(1)
  for (let i = 1; i <= CAP; i++) {
    const a = (i / CAP) * (Math.PI / 2)
    rings.push({ at: path.getPointAt(1).addScaledVector(t1, r1 * Math.sin(a)), r: r1 * Math.cos(a), tangent: t1 })
  }
  const positions: number[] = []
  const index: number[] = []
  const side = new Vector3(0, 0, 1)
  for (const ring of rings) {
    // The spine lies nearly flat in the picture plane, so (tangent x depth) is a stable sideways direction.
    const normal = new Vector3().crossVectors(ring.tangent, side).normalize()
    const binormal = new Vector3().crossVectors(normal, ring.tangent).normalize()
    for (let j = 0; j < RADIAL; j++) {
      const a = (j / RADIAL) * Math.PI * 2
      const p = ring.at.clone().addScaledVector(normal, Math.cos(a) * ring.r).addScaledVector(binormal, Math.sin(a) * ring.r)
      positions.push(p.x, p.y, p.z)
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < RADIAL; j++) {
      const a = i * RADIAL + j
      const b = i * RADIAL + ((j + 1) % RADIAL)
      const c = a + RADIAL
      const d = b + RADIAL
      index.push(a, c, b, b, c, d)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** Puts a face part on the head's surface at (x, y), facing out. */
function onHead(obj: Object3D, x: number, y: number, lift = 0): void {
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
  const n = new Vector3(x, y, z).normalize()
  obj.position.copy(n).multiplyScalar(1 + lift)
  obj.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n))
}

/** An arc drawn on the head's surface, from a list of (x, y) points. */
function arcOnHead(points: [number, number][], radius: number): TubeGeometry {
  const path = new CatmullRomCurve3(
    points.map(([x, y]) => new Vector3(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).normalize().multiplyScalar(1.012)),
  )
  return new TubeGeometry(path, 24, radius, 8, false)
}

interface Eye {
  root: Group
  open: Mesh
  glint: Mesh
  happy: Mesh
}

export class SemaScene {
  readonly renderer: WebGLRenderer
  readonly player = new SemaPlayer()
  readonly finish: FinishProps
  private scene = new Scene()
  private camera = new PerspectiveCamera(18, 1, 0.1, 200)
  private root = new Group()
  private squash = new Group()
  private body = new Group()
  private head = new Group()
  private face = new Group()
  private tailPivot = new Group()
  private tailMesh: Mesh
  private tailOutline: Mesh
  private eyes: Eye[] = []
  private cheeks: Mesh[] = []
  private smile: Mesh
  private laugh: Group
  private shadow: Mesh
  private toon = toonMaterial()
  private outline = new ShaderMaterial({
    vertexShader: OUTLINE_VERTEX,
    fragmentShader: OUTLINE_FRAGMENT,
    side: BackSide,
    uniforms: { uWidth: { value: 0.05 }, uColor: { value: new Color(SKIN.eye) } },
  })
  private shadowMat = new ShaderMaterial({
    vertexShader: UV_VERTEX,
    fragmentShader: SHADOW_FRAGMENT,
    transparent: true,
    depthWrite: false,
    uniforms: { uCore: { value: 0.3 }, uSoft: { value: 0.16 }, uColor: { value: new Color('#1c1a2e') } },
  })
  private light: LightSide = 'left'
  private dark = false
  private tailName: SemaTailName
  private headY = HEAD_ABOVE_TAIL_BOTTOM + FLOAT - BODY_PIVOT
  private size = { width: 1, height: 1, semaHeight: 1, ground: 0.08 }
  /** CPU time of the last frames, for the trial page's numbers. */
  readonly frameMs: number[] = []

  constructor(canvas: HTMLCanvasElement, options: SemaSceneOptions) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.setClearColor(0x000000, 0)
    this.tailName = options.tail ?? 'jenson'

    // Ground and shadow.
    this.shadow = new Mesh(new PlaneGeometry(2, 2), this.shadowMat)
    // It faces the camera: seen almost level, a flat ground shadow would shrink to a line.
    this.shadow.position.set(0, 0, -0.4)
    this.shadow.renderOrder = -1
    this.scene.add(this.shadow)

    // Body: squash about the comma's lowest point, turn about the middle.
    this.scene.add(this.root)
    this.root.add(this.squash)
    this.squash.position.y = FLOAT
    this.squash.add(this.body)
    this.body.position.y = BODY_PIVOT - FLOAT
    this.body.rotation.order = 'YXZ'

    const headGeo = new SphereGeometry(1, 64, 48)
    const headMesh = new Mesh(headGeo, this.toon)
    this.head.add(headMesh, outlineOf(headGeo, this.outline))
    this.head.scale.set(1, 0.97, 0.95)
    this.head.position.y = this.headY
    this.body.add(this.head)
    this.head.add(this.face)

    // The comma swings about its dot.
    const commaGeo = commaGeometry(this.tailName)
    this.tailMesh = new Mesh(commaGeo, this.toon)
    this.tailOutline = outlineOf(commaGeo, this.outline)
    this.tailPivot.position.y = this.headY - DOT_BELOW_HEAD
    this.tailPivot.add(this.tailMesh, this.tailOutline)
    this.body.add(this.tailPivot)

    // Face: two bead eyes with a shine, happy arcs for a squint, cheeks, a small smile and an open laugh.
    const eyeMat = new MeshBasicMaterial({ color: new Color(SKIN.eye) })
    const glintMat = new MeshBasicMaterial({ color: new Color(SKIN.glint) })
    for (const side of [-1, 1]) {
      const root = new Group()
      onHead(root, 0.27 * side, 0.1, -0.03)
      const open = new Mesh(new SphereGeometry(1, 24, 16), eyeMat)
      open.scale.set(0.105, 0.18, 0.07)
      const glint = new Mesh(new SphereGeometry(0.036, 12, 8), glintMat)
      glint.position.set(-0.035, 0.07, 0.07)
      const happy = new Mesh(
        new TubeGeometry(
          new CatmullRomCurve3([new Vector3(-0.1, -0.03, 0.04), new Vector3(0, 0.06, 0.06), new Vector3(0.1, -0.03, 0.04)]),
          16, 0.026, 6, false,
        ),
        eyeMat,
      )
      root.add(open, glint, happy)
      this.face.add(root)
      this.eyes.push({ root, open, glint, happy })

      const cheek = new Mesh(
        new CircleGeometry(0.1, 24),
        new MeshBasicMaterial({ color: new Color(SKIN.blush[3]!), transparent: true, opacity: 0.4, depthWrite: false }),
      )
      onHead(cheek, 0.5 * side, -0.12, 0.012)
      cheek.scale.set(1.3, 0.75, 1)
      this.face.add(cheek)
      this.cheeks.push(cheek)
    }
    this.smile = new Mesh(arcOnHead([[-0.09, -0.2], [0, -0.26], [0.09, -0.2]], 0.022), eyeMat)
    this.face.add(this.smile)
    this.laugh = new Group()
    const laughShape = new Shape()
    laughShape.moveTo(-0.11, 0)
    laughShape.quadraticCurveTo(-0.1, -0.15, 0, -0.15)
    laughShape.quadraticCurveTo(0.1, -0.15, 0.11, 0)
    laughShape.closePath()
    const mouth = new Mesh(new ShapeGeometry(laughShape, 16), new MeshBasicMaterial({ color: new Color(SKIN.inside), side: DoubleSide }))
    const tongue = new Mesh(new CircleGeometry(0.055, 16, 0, Math.PI), new MeshBasicMaterial({ color: new Color(SKIN.tongue), side: DoubleSide }))
    tongue.rotation.z = Math.PI
    tongue.position.set(0.01, -0.15, 0.002)
    tongue.scale.set(1, 0.7, 1)
    this.laugh.add(mouth, tongue)
    onHead(this.laugh, 0, -0.18, 0.01)
    this.face.add(this.laugh)

    this.finish = new FinishProps()
    this.scene.add(this.finish.group)

    this.setLight(options.light ?? 'left')
    this.setDark(options.dark ?? false)
    this.resize(options.width, options.height, options.semaHeight, options.ground)
  }

  /** Light from the left, the right or above: the shading, the shine, the rim and the shadow all follow it. */
  setLight(side: LightSide): void {
    this.light = side
    const key = KEY_DIRS[side]
    ;(this.toon.uniforms.uKey!.value as Vector3).copy(key)
    const rim = new Vector3(side === 'right' ? -0.86 : 0.86, 0.1, -0.28).normalize()
    ;(this.toon.uniforms.uRimDir!.value as Vector3).copy(rim)
  }

  setDark(dark: boolean): void {
    this.dark = dark
    ;(this.shadowMat.uniforms.uColor!.value as Color).set(dark ? '#000000' : '#1c1a2e')
    this.finish.setDark(dark)
  }

  resize(width: number, height: number, semaHeight: number, ground = 0.08): void {
    this.size = { width, height, semaHeight, ground }
    const dpr = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 2)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(width, height, false)
    const visibleH = (height * SEMA_WORLD_HEIGHT) / semaHeight
    const fov = (this.camera.fov * Math.PI) / 180
    const distance = visibleH / 2 / Math.tan(fov / 2)
    const centreY = visibleH / 2 - ground * visibleH
    // A little from above, so the ground and its shadow read as a floor.
    const tilt = 0.08
    this.camera.aspect = width / height
    this.camera.position.set(0, centreY + distance * Math.sin(tilt), distance * Math.cos(tilt))
    this.camera.lookAt(0, centreY, 0)
    this.camera.updateProjectionMatrix()
  }

  /** CSS pixels per head radius, for a page that moves Sema by pixels. */
  get pxPerUnit(): number {
    return this.size.semaHeight / SEMA_WORLD_HEIGHT
  }

  /** Advances by dt seconds and draws one frame. */
  frame(dtSeconds: number): void {
    const t0 = performance.now()
    const pose = this.player.step(dtSeconds)
    this.apply(pose)
    this.finish.update(dtSeconds)
    this.renderer.render(this.scene, this.camera)
    this.frameMs.push(performance.now() - t0)
    if (this.frameMs.length > 240) this.frameMs.shift()
  }

  private apply(p: Pose): void {
    this.root.position.set(p.x, p.y, 0)
    const s = Math.max(0, 1 + p.scale)
    const stretch = Math.max(-0.6, Math.min(0.8, p.stretch))
    const wide = 1 - stretch * 0.5
    this.squash.scale.set(s * wide, s * (1 + stretch), s * wide)
    this.squash.visible = s > 0.001
    this.body.rotation.set(p.pitch, p.yaw, p.roll)

    this.face.rotation.set(p.lookY * 0.3, p.lookX * 0.42, 0)
    const lid = Math.max(0, Math.min(1, p.lid))
    const squint = Math.max(0, Math.min(1, p.squint))
    const open = (1 - lid * 0.92) * (1 - squint)
    for (const eye of this.eyes) {
      eye.open.visible = open > 0.06
      eye.open.scale.y = 0.18 * Math.max(open, 0.06)
      eye.glint.visible = open > 0.55
      eye.happy.visible = squint > 0.05
      eye.happy.scale.set(1, Math.max(0.01, squint), 1)
    }
    const blush = Math.max(0, Math.min(1, p.blush))
    for (const cheek of this.cheeks) (cheek.material as MeshBasicMaterial).opacity = 0.35 + 0.5 * blush
    const mouth = Math.max(0, Math.min(1, p.mouth))
    this.smile.visible = mouth < 0.5
    this.laugh.visible = mouth >= 0.5
    this.laugh.scale.set(0.8 + 0.2 * mouth, 0.5 + 0.5 * mouth, 1)

    this.tailPivot.rotation.z = TAIL_LEAN + p.tail
    this.tailPivot.position.y = this.headY - DOT_BELOW_HEAD - Math.max(-0.2, p.tailDrop)
    this.toon.uniforms.uGlow!.value = Math.max(0, Math.min(1, p.glow))

    // The contact shadow: tight and dark near the ground, wide and faint as Sema rises; wider when squashed;
    // pushed away from the light.
    const lift = Math.max(0, p.y)
    const near = Math.exp(-lift * 1.4)
    const squashWide = 1 + Math.max(0, -stretch) * 0.9 - Math.max(0, stretch) * 0.3
    const w = (0.95 + (1 - near) * 0.45) * squashWide * s
    this.shadow.scale.set(w, w * 0.2, 1)
    const away = this.light === 'left' ? 1 : this.light === 'right' ? -1 : 0
    this.shadow.position.x = p.x + away * (0.18 + lift * 0.25)
    this.shadowMat.uniforms.uCore!.value = (this.dark ? 0.55 : 0.34) * near * near * Math.min(1, s * 1.5)
    this.shadowMat.uniforms.uSoft!.value = (this.dark ? 0.32 : 0.2) * (0.4 + 0.6 * near) * Math.min(1, s * 1.5)
  }

  dispose(): void {
    this.scene.traverse(obj => {
      const mesh = obj as Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const mat = mesh.material as { dispose?: () => void } | undefined
      mat?.dispose?.()
    })
    this.renderer.dispose()
  }
}
