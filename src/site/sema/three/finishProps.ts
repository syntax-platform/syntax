import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  type Blending,
} from 'three'
import { bezier, type Curve } from './moves'

/**
 * Everything around Sema when a course is finished. Times are ms from the start, on the same clock as Sema's finish
 * move (moves.ts, finishMove): charge 0 to 1,000, launch at 1,000, burst at 1,450, the turn until 2,450, landing at
 * 2,850, then a calm glow that stays.
 *
 * Layers, back to front: turning rays, the light disc on the ground with its ring, two beams, a shockwave ring,
 * sparks that fly out, confetti that falls, and twinkles that keep coming.
 */

const SNAP: Curve = [0, 0.85, 0.15, 1]
const SHOOT: Curve = [0, 0.4, 0, 1]
const POP: Curve = [0.3, 1.7, 0.6, 1]

const LIGHT_COLOURS = ['#1d55ee', '#5069ce', '#e884bf', '#f5b400', '#24a27a', '#6593ec']
const DARK_COLOURS = ['#5c8bff', '#8bbcf8', '#f7a3c9', '#ffd66b', '#8be8a5', '#bfe3ff']

const between = (t: number, a: number, b: number, curve: Curve = [0.5, 0, 0.5, 1]) =>
  bezier(curve, Math.max(0, Math.min(1, (t - a) / (b - a))))

/** A fast deterministic random, so every finish looks the same in a test. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function starGeometry(points: number, inner: number): ShapeGeometry {
  const shape = new Shape()
  for (let i = 0; i <= points * 2; i++) {
    const r = i % 2 ? inner : 1
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  return new ShapeGeometry(shape)
}

const GLOW_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`

/** A round light that fades from the middle out. */
const DISC_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  float r = length(vUv * 2.0 - 1.0);
  float a = (1.0 - smoothstep(0.0, 1.0, r)) * uAlpha;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`

/** A beam: bright at the ground, gone at the top, soft at its sides. */
const BEAM_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  float side = sin(vUv.x * 3.14159 * 2.0) * 0.5 + 0.5;
  float a = pow(1.0 - vUv.y, 1.6) * (0.35 + 0.65 * side) * uAlpha;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`

/** Soft rays turning round the middle. */
const RAYS_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
uniform float uTurn;
uniform float uWidth;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float ang = atan(p.y, p.x) + uTurn;
  float ray = pow(max(0.0, cos(ang * 5.0)), uWidth);
  float a = ray * smoothstep(1.0, 0.25, r) * smoothstep(0.0, 0.18, r) * uAlpha;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`

function glowMaterial(fragment: string, extra: Record<string, { value: unknown }> = {}): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: GLOW_VERTEX,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { uColor: { value: new Color('#ffffff') }, uAlpha: { value: 0 }, ...extra },
  })
}

interface Spark {
  angle: number
  from: number
  to: number
  z: number
  size: number
  spin: number
  delay: number
}

interface Confetto {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  rx: number
  ry: number
  wx: number
  wy: number
}

const SPARKS = 22
const CONFETTI = 44
const TWINKLES = 12
const BODY_MIDDLE = 2.2

/**
 * The pad, its ring and the shockwave lie on the ground, tipped a little towards the camera: seen from Sema's nearly
 * level camera a truly flat ring would be a line.
 */
const PAD_TILT = -Math.PI / 2 + 0.32

export class FinishProps {
  readonly group = new Group()
  private t = -1
  private dark = false
  private disc = new Mesh(new PlaneGeometry(2, 2), glowMaterial(DISC_FRAGMENT))
  private ring = new Mesh(new RingGeometry(0.86, 1, 64), new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide }))
  private shock = new Mesh(new RingGeometry(0.9, 1, 64), new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide }))
  private beams: Mesh[] = []
  private rays: Mesh[] = []
  private sparks: InstancedMesh
  private sparkData: Spark[] = []
  private confetti: InstancedMesh
  private confettoData: Confetto[] = []
  private twinkles: InstancedMesh
  private twinkleAt: { x: number; y: number; z: number; delay: number; size: number }[] = []
  private dummy = new Object3D()
  private matrix = new Matrix4()

  constructor() {
    this.group.visible = false
    this.disc.rotation.x = PAD_TILT
    this.disc.position.y = 0.01
    this.disc.scale.set(1.8, 1.8, 1)
    this.ring.rotation.x = PAD_TILT
    this.ring.position.y = 0.02
    this.shock.rotation.x = PAD_TILT
    this.shock.position.y = 0.015

    for (let i = 0; i < 2; i++) {
      const rays = new Mesh(new PlaneGeometry(1, 1), glowMaterial(RAYS_FRAGMENT, { uTurn: { value: 0 }, uWidth: { value: 6 } }))
      rays.position.set(0, BODY_MIDDLE + 0.6, -2.5)
      rays.scale.setScalar(i ? 9 : 11)
      this.rays.push(rays)
      this.group.add(rays)
    }
    this.group.add(this.disc, this.ring)
    for (const radius of [1.15, 0.75]) {
      const beam = new Mesh(new CylinderGeometry(radius, radius * 1.08, 7, 48, 1, true), glowMaterial(BEAM_FRAGMENT))
      beam.geometry.translate(0, 3.5, 0)
      this.beams.push(beam)
      this.group.add(beam)
    }
    this.group.add(this.shock)

    const random = rng(7)
    this.sparks = new InstancedMesh(starGeometry(4, 0.32), new MeshBasicMaterial({ transparent: true, depthWrite: false }), SPARKS)
    this.sparks.instanceMatrix.setUsage(DynamicDrawUsage)
    for (let i = 0; i < SPARKS; i++) {
      // Spread round a circle, weighted upward, the way light bursts from where Sema left the ground.
      const angle = (i / SPARKS) * Math.PI * 2 + (random() - 0.5) * 0.25
      this.sparkData.push({
        angle,
        from: 0.5 + random() * 0.5,
        to: 2.6 + random() * 1.9,
        z: (random() - 0.5) * 1.5,
        size: 0.13 + random() * 0.12,
        spin: (random() - 0.5) * 6,
        delay: Math.floor(random() * 4) * 42,
      })
    }
    this.confetti = new InstancedMesh(new PlaneGeometry(0.1, 0.2), new MeshBasicMaterial({ side: DoubleSide, transparent: true, depthWrite: false }), CONFETTI)
    this.confetti.instanceMatrix.setUsage(DynamicDrawUsage)
    this.twinkles = new InstancedMesh(starGeometry(4, 0.18), new MeshBasicMaterial({ transparent: true, depthWrite: false }), TWINKLES)
    this.twinkles.instanceMatrix.setUsage(DynamicDrawUsage)
    for (let i = 0; i < TWINKLES; i++) {
      const a = (i / TWINKLES) * Math.PI * 2 + random() * 0.4
      const r = 2.3 + random() * 1.5
      this.twinkleAt.push({
        x: Math.cos(a) * r * 1.15,
        y: BODY_MIDDLE + 0.4 + Math.sin(a) * r * 0.85,
        z: -0.5,
        delay: Math.floor(random() * 10) * 180,
        size: 0.1 + random() * 0.1,
      })
    }
    this.group.add(this.sparks, this.confetti, this.twinkles)
    this.setDark(false)
  }

  setDark(dark: boolean): void {
    this.dark = dark
    const colours = dark ? DARK_COLOURS : LIGHT_COLOURS
    const accent = new Color(colours[0]!)
    const soft = new Color(dark ? '#bfe3ff' : '#6593ec')
    // On a light page an added light vanishes into white, so light mode draws in colour and dark mode adds light.
    const blend: Blending = dark ? AdditiveBlending : NormalBlending
    for (const m of [this.disc, ...this.beams, ...this.rays]) {
      const mat = m.material as ShaderMaterial
      mat.blending = blend
      ;(mat.uniforms.uColor!.value as Color).copy(m === this.disc ? accent : soft)
    }
    ;(this.ring.material as MeshBasicMaterial).color.copy(accent)
    ;(this.shock.material as MeshBasicMaterial).color.copy(soft)
    const c = new Color()
    for (let i = 0; i < SPARKS; i++) this.sparks.setColorAt(i, c.set(colours[i % colours.length]!))
    for (let i = 0; i < CONFETTI; i++) this.confetti.setColorAt(i, c.set(colours[(i * 7) % colours.length]!))
    for (let i = 0; i < TWINKLES; i++) this.twinkles.setColorAt(i, c.set(dark ? '#ffffff' : colours[(i * 3) % colours.length]!))
    for (const mesh of [this.sparks, this.confetti, this.twinkles]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  /** Starts the finish from its first frame. */
  start(): void {
    this.t = 0
    this.group.visible = true
    const random = rng(11)
    this.confettoData = []
    for (let i = 0; i < CONFETTI; i++) {
      const a = -Math.PI / 2 + (random() - 0.5) * 2.2
      const speed = 6 + random() * 4.5
      this.confettoData.push({
        x: (random() - 0.5) * 0.8,
        y: 1.2,
        z: (random() - 0.5) * 0.8,
        vx: Math.sin(a + Math.PI / 2) * speed * 0.55,
        vy: speed * (0.75 + random() * 0.35),
        vz: (random() - 0.5) * 2,
        rx: random() * 6,
        ry: random() * 6,
        wx: (random() - 0.5) * 14,
        wy: (random() - 0.5) * 14,
      })
    }
  }

  stop(): void {
    this.t = -1
    this.group.visible = false
  }

  get running(): boolean {
    return this.t >= 0
  }

  update(dtSeconds: number): void {
    if (this.t < 0) return
    const dt = Math.min(dtSeconds, 1 / 20)
    this.t += dt * 1000
    const t = this.t

    // The disc: in by 300, trembling brighter until the launch, a flash at 1,000, then a calm glow.
    const discIn = between(t, 0, 300, SNAP)
    const charge = between(t, 300, 1000, [0.6, 0, 1, 1])
    const tremble = t > 400 && t < 1000 ? (Math.floor(t / 67) % 2 ? 0.08 : -0.08) * charge : 0
    const flash = t >= 1000 ? Math.exp(-(t - 1000) / 260) : 0
    const discAlpha = discIn * (0.45 + 0.35 * charge + tremble) * (t < 1000 ? 1 : 0.55 + 0.45 * flash)
    ;(this.disc.material as ShaderMaterial).uniforms.uAlpha!.value = (this.dark ? 0.9 : 0.55) * discAlpha
    this.disc.scale.setScalar(1.8 * discIn * (1 + 0.25 * flash))
    const ring = this.ring.material as MeshBasicMaterial
    ring.opacity = discIn * (this.dark ? 0.9 : 0.75)
    this.ring.scale.setScalar(1.25 * discIn * (1 - 0.06 * charge + 0.12 * flash))

    // Beams shoot up at the launch, stay through the turn, fade by 3,400.
    const beamUp = between(t, 1000, 1450, SNAP)
    const beamOut = 1 - between(t, 2400, 3400)
    this.beams.forEach((beam, i) => {
      beam.scale.set(1, Math.max(0.002, beamUp * (i ? 0.85 : 1)), 1)
      ;(beam.material as ShaderMaterial).uniforms.uAlpha!.value = (this.dark ? 0.55 : 0.32) * beamUp * beamOut * (i ? 1.2 : 1)
    })

    // The shockwave: a ring that leaves the disc at the launch.
    const shockT = between(t, 1000, 1900, SHOOT)
    this.shock.visible = t >= 1000 && t < 1900
    this.shock.scale.setScalar(1.2 + 4.6 * shockT)
    ;(this.shock.material as MeshBasicMaterial).opacity = (1 - shockT) * 0.8

    // Rays behind, turning in opposite directions, breathing wider and narrower every 2 s.
    const raysIn = between(t, 1450, 1950)
    this.rays.forEach((rays, i) => {
      const mat = rays.material as ShaderMaterial
      mat.uniforms.uAlpha!.value = raysIn * (this.dark ? 0.32 : 0.18) * (i ? 0.8 : 1)
      mat.uniforms.uTurn!.value = (t / 1000) * (i ? -0.35 : 0.25)
      mat.uniforms.uWidth!.value = 7 + 5 * Math.sin((t / 2000) * Math.PI * 2 + i)
    })

    // Sparks fly out from the middle with a sharp start, grow then shrink, and fade by 1,700 after they leave.
    const sparkMat = this.sparks.material as MeshBasicMaterial
    sparkMat.opacity = 1
    for (let i = 0; i < SPARKS; i++) {
      const s = this.sparkData[i]!
      const local = t - 1450 - s.delay
      const fly = between(local, 0, 1600, SHOOT)
      const alive = local >= 0 && local < 1700
      const r = s.from + (s.to - s.from) * fly
      const grow = local < 500 ? 0.5 + 0.5 * between(local, 0, 500, POP) : 1 - 0.6 * between(local, 500, 1700)
      const fade = 1 - between(local, 1000, 1700)
      const up = Math.sin(s.angle)
      this.dummy.position.set(Math.cos(s.angle) * r * 1.2, BODY_MIDDLE + up * r * (up < 0 ? 0.45 : 1), s.z)
      this.dummy.rotation.set(0, 0, s.spin * (local / 1000))
      this.dummy.scale.setScalar(alive ? s.size * grow * Math.max(0.001, fade) : 0.0001)
      this.dummy.updateMatrix()
      this.sparks.setMatrixAt(i, this.dummy.matrix)
    }
    this.sparks.instanceMatrix.needsUpdate = true

    // Confetti: thrown up at the burst, falling under gravity with drag, tumbling, gone by 4,600.
    const confettiOn = t >= 1450
    for (let i = 0; i < CONFETTI; i++) {
      const c = this.confettoData[i]
      if (!c || !confettiOn) {
        this.confetti.setMatrixAt(i, this.matrix.makeScale(0.0001, 0.0001, 0.0001))
        continue
      }
      c.vy -= 9.5 * dt
      const drag = Math.exp(-1.6 * dt)
      c.vx *= drag
      c.vz *= drag
      if (c.vy < -2.2) c.vy = -2.2 + (c.vy + 2.2) * drag
      c.x += c.vx * dt
      c.y += c.vy * dt
      c.z += c.vz * dt
      c.rx += c.wx * dt
      c.ry += c.wy * dt
      const fade = 1 - between(t, 3800, 4600)
      this.dummy.position.set(c.x, c.y, c.z)
      this.dummy.rotation.set(c.rx, c.ry, c.rx * 0.5)
      this.dummy.scale.setScalar(Math.max(0.0001, fade))
      this.dummy.updateMatrix()
      this.confetti.setMatrixAt(i, this.dummy.matrix)
    }
    this.confetti.instanceMatrix.needsUpdate = true

    // Twinkles: from 2,000 each grows in 467 ms, vanishes in 200, waits, and comes again every 1,800 ms.
    for (let i = 0; i < TWINKLES; i++) {
      const w = this.twinkleAt[i]!
      const local = t - 2000 - w.delay
      let k = 0
      if (local >= 0) {
        const phase = local % 1800
        k = phase < 467 ? between(phase, 0, 467, [0, 0, 0.5, 1]) : phase < 667 ? 1 - between(phase, 467, 667, [0.5, 0, 1, 1]) : 0
      }
      this.dummy.position.set(w.x, w.y, w.z)
      this.dummy.rotation.set(0, 0, k * 0.6)
      this.dummy.scale.setScalar(Math.max(0.0001, k * w.size))
      this.dummy.updateMatrix()
      this.twinkles.setMatrixAt(i, this.dummy.matrix)
    }
    this.twinkles.instanceMatrix.needsUpdate = true
  }
}
