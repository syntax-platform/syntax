// The rover's world: one small planet with a road map on it, lit by one sun, and a camera that sees the whole map while
// the learner thinks and comes along once the rover drives.
import { BackSide, Color, Group, Matrix4, Mesh, PerspectiveCamera, ShaderMaterial, SphereGeometry, Vector3, type Object3D, type Texture } from 'three'
import type { RoadMap, RoverPlace } from '@syntax-platform/course'
import type { Pose, Ride } from '../ride'
import { AXLE, SIZE } from '../path'
import type { World } from '../worlds'
import { breathing } from '../../stage3d/breath'
import { cardOf, type Light } from '../../stage3d/card'
import type { Mood } from '../../stage3d/robot'
import { emptied, haze } from '../../stage3d/kit'
import { skyOf } from '../../stage3d/sky'
import { baseFor, baseOf } from './base'
import { globeOf } from './globe'
import { landOf, RISE, type Land } from './land'
import { machineOf } from './machine'
import { padsOf, type Prize } from './pads'
import { shyOf } from './shy'
import { trailOf } from './trail'
import { worksOn } from './works'

interface Look extends Land, Light { airy: number; goal: string; lamps: number }
/** What is the same in every world. */
const LOOK = { road: '#3d4560', curb: '#fff1e0', line: '#ffd27a', sun: '#fff0d8', sunny: 3.3, from: [-1.9, 2, 0.35], sky: '#9db4ff', airy: 1.2, room: 0.3, goal: '#3f74ff', lamps: 1.5, fill: 0.85 } as const

export interface View { pose: Pose; mood: Mood; peek: number; lids: number; nod: number; since: readonly number[]; prize: Prize | null; up: number; tall: number; follow: number; high: number; posed: boolean; ms: number; ride: Ride | null; at: number; prints: number; shade?: boolean }
export type Stage = Awaited<ReturnType<typeof stageOf>>

export async function stageOf(sheet: HTMLCanvasElement, { map, goals, world, art, room, width, height, ratio, calm }: { map: RoadMap; goals: readonly RoverPlace[]; world: World; art: Texture[]; room: Texture; width: number; height: number; ratio: number; calm?: () => Promise<void> }) {
  const breathe = breathing(calm ? 4 : undefined)
  const look: Look = { ...world, ...LOOK }
  const [xs, ys] = [map.places.map(([x]) => x), map.places.map(([, y]) => y)]
  const box = { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) }
  const middle = [(box.left + box.right) / 2, (box.low + box.high) / 2] as const
  const reach = Math.hypot((box.right - box.left) / 2, (box.high - box.low) / 2) + 0.35
  // A map that goes far up lies on a larger ball, or its far end would be seen from the side.
  const steep = Math.max(0, (box.high - box.low - (box.right - box.left)) / (2 * reach))
  const globe = globeOf(middle, reach * (1.75 + 1.3 * steep))

  const card = cardOf(sheet, { light: look, reach, room, width, height, ratio })
  const { scene } = card

  const home = baseFor(box, goals)
  const land = await landOf(map, goals, globe, middle, reach, look, breathe, [home])
  scene.add(land.all)
  await breathe()
  const matrix = new Matrix4()
  const glow = haze()
  worksOn(scene, map, goals, globe, look, matrix)
  const pads = padsOf(scene, goals, globe, glow, look, matrix)
  const base = baseOf(scene, globe, home, land.high(home.x, home.y), matrix)
  const shy = shyOf(scene, globe, land.craters.filter(({ x, y }) => x > box.left - 0.1 && x < box.right + 0.1 && y > box.low), land.high, world, matrix)
  const trail = trailOf(scene, globe, glow, look)
  await breathe()

  // ---- Air round the planet -----------------------------------------------------------------------------
  const air = new Mesh(new SphereGeometry(globe.ball * 1.1, 64, 48), new ShaderMaterial({
    transparent: true, depthWrite: false, side: BackSide, uniforms: { colour: { value: new Color(look.air) }, much: { value: look.airy } },
    vertexShader: 'varying vec3 n; varying vec3 v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n; varying vec3 v; uniform vec3 colour; uniform float much; void main() { float a = max(0., dot(n, v)); gl_FragColor = vec4(colour, smoothstep(0., .62, a) * smoothstep(0., .62, a) * much); }',
  }))
  air.position.y = -globe.ball
  scene.add(air)

  const rover = machineOf(glow)
  rover.whole.scale.setScalar(SIZE)
  const held = new Group()
  held.matrixAutoUpdate = false
  held.add(rover.whole)
  scene.add(held)
  rover.beam.intensity = look.lamps
  await breathe()

  // ---- Camera --------------------------------------------------------------------------------------------
  const eye = new PerspectiveCamera(27, width / height, 0.1, 400)
  /** How steeply it looks down. Lower on a wide picture, so that the map spreads over the width and is larger. */
  let down = 0
  const aim = new Vector3()
  const see = (target: Vector3, away: number, round = 0) => {
    const flat = Math.cos(down) * away
    eye.position.set(target.x + Math.sin(round) * flat, target.y + Math.sin(down) * away, target.z + Math.cos(round) * flat)
    eye.lookAt(target)
    eye.updateMatrixWorld()
  }
  const edges = [box.left - 0.54, box.right + 0.54].flatMap(x => [box.low - 0.3, middle[1], box.high + 0.34].map(y => globe.at(x, y, 0.05)))
  edges.push(globe.at(middle[0], box.low - 0.34), globe.at(middle[0], box.high + 0.4, 0.3))
  const p = new Vector3()
  const whole = { target: new Vector3(), away: 6 }
  /** From where the whole map is seen. */
  const fit = () => {
    let [near, far] = [reach, reach * 14]
    for (let i = 0; i < 26; i++) {
      const away = (near + far) / 2
      // The middle of what is seen, up and down, stands a little under the middle of the picture: the sky is over it.
      let z = 0
      for (let k = 0; k < 6; k++) {
        see(aim.set(0, 0, z), away)
        const seen = edges.map(one => p.copy(one).project(eye).y)
        z -= ((Math.min(...seen) + Math.max(...seen)) / 2 + 0.1) * away * 0.24
      }
      const fits = edges.every(one => { p.copy(one).project(eye); return Math.abs(p.x) < 0.98 && p.y < 0.72 && p.y > -0.93 })
      if (fits) { far = away; whole.target.copy(aim); whole.away = away } else near = away
    }
    see(whole.target, whole.away)
  }
  let sky: ReturnType<typeof skyOf> | null = null
  // The middle of the star in the count, which lies over the corner of the picture.
  const corner = { x: 0, y: 0 }
  /** How many pixels a road's length has one step before the eye. */
  let unit = 0
  const size = (width: number, height: number) => {
    card.size(width, height)
    unit = height / (2 * Math.tan((eye.fov * Math.PI) / 360))
    eye.aspect = width / height
    eye.updateProjectionMatrix()
    down = ((49 - 8 * Math.min(1, Math.max(0, eye.aspect - 1.15))) * Math.PI) / 180
    fit()
    if (sky) { scene.remove(sky.all); emptied(sky.all, false) }
    sky = skyOf(world.sky, art, eye, whole.away)
    scene.add(sky.all)
    corner.x = (27.5 / width) * 2 - 1
    corner.y = 1 - (26 / height) * 2
  }
  size(width, height)
  const into = new Vector3()
  /** The count, just before the eye, as a place on a pad. */
  const count = (pad: Object3D) => pad.worldToLocal(into.set(corner.x, corner.y, 0.5).unproject(eye).sub(eye.position).normalize().multiplyScalar(whole.away * 0.5).add(eye.position))
  const spot = new Vector3()
  const [stand, tip, back] = [new Matrix4(), new Matrix4(), new Matrix4()]

  function show({ pose, mood, peek, lids, nod, since, prize, up, tall, follow, high, posed, ms, ride, at, prints, shade = true }: View) {
    rover.pose(pose, { mood, peek, lids, nod })
    globe.stand(pose.x, pose.y, pose.turn, RISE, stand)
    trail.under(stand, up)
    if (pose.tip) {
      // Over an edge it tips about its front wheels.
      const z = AXLE * SIZE
      stand.multiply(back.makeTranslation(0, 0, z)).multiply(tip.makeRotationX(pose.tip)).multiply(back.makeTranslation(0, 0, -z))
    }
    // In the air, and squashed as it leaves the ground and comes down.
    if (up || tall !== 1) stand.multiply(back.makeTranslation(0, up, 0)).multiply(tip.makeScale(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall)))
    held.matrix.copy(stand)
    globe.at(pose.x, pose.y, 0.1 + high * 0.75, spot)
    aim.lerpVectors(whole.target, spot, follow * (0.62 + 0.2 * high))
    if (posed) {
      // The one picture of the end, with motion off: a step back, so that the star in the air is in it with the whole map.
      globe.at(pose.x, pose.y, 0.85, spot)
      aim.lerpVectors(whole.target, spot, 0.16)
      see(aim, whole.away * 1.14)
    } else see(aim, whole.away * (1 - 0.28 * follow), ((pose.x - middle[0]) / reach) * 0.3 * follow)
    sky!.drift(ms)
    base.show(ms)
    shy.show(ms, pose)
    pads.show(ms, since, prize, count, eye.position, unit, land.wave.value)
    trail.show(ride, at, prints)
    card.draw(eye, shade)
  }

  await card.ready(eye, calm)
  return {
    show, size, goals, sharpen: card.sharpen,
    end() { for (const one of art) one.dispose(); card.end() },
  }
}
