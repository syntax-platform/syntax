// The picture card: one renderer, a scene with one sun, a sky that shines and the light of a room in what is smooth.
// It makes its first picture ready while the page goes on, and gives everything back at the end.
import { DirectionalLight, HemisphereLight, NeutralToneMapping, PCFShadowMap, Scene, WebGLRenderer, type Camera, type Object3D, type Texture } from 'three'
import { emptied } from './kit'
import { bestSharp, SHARP } from './pacer'
import { roomOf } from './room'

export interface Light {
  /** The sun, how strong it is, and where it stands against what it shines on. */
  sun: string; sunny: number; from: readonly [x: number, y: number, z: number]
  /** The light from above and from the ground, how strong it is, and how much of the room is seen in what shines. */
  sky: string; under: string; fill: number; room: number
}
export type Card = ReturnType<typeof cardOf>

/** `reach` is how far there is something round the middle that throws a shadow. */
export function cardOf(sheet: HTMLCanvasElement, { light, reach, room, width, height, ratio }: { light: Light; reach: number; room: Texture; width: number; height: number; ratio: number }) {
  const paint = new WebGLRenderer({ canvas: sheet, antialias: true, powerPreference: 'low-power' })
  paint.toneMapping = NeutralToneMapping
  paint.shadowMap.enabled = true
  paint.shadowMap.type = PCFShadowMap
  paint.shadowMap.autoUpdate = false
  const scene = new Scene()
  const lit = roomOf(paint, room)
  scene.environment = lit.texture
  scene.environmentIntensity = light.room
  scene.add(new HemisphereLight(light.sky, light.under, light.fill))
  const sun = new DirectionalLight(light.sun, light.sunny)
  const [x, y, z] = light.from
  sun.position.set(x, y, z).multiplyScalar(reach)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -reach * 1.25, right: reach * 1.25, top: reach * 1.25, bottom: -reach * 1.25, near: 0.1, far: reach * 7 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.012
  sun.shadow.radius = 5
  scene.add(sun)

  let [wide, tall, level] = [width, height, bestSharp()]
  const measure = () => {
    const [sharp, side] = SHARP[level]!
    paint.setPixelRatio(Math.max(1, ratio * sharp))
    paint.setSize(wide, tall, false)
    if (sun.shadow.mapSize.x !== side) { sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(side, side) }
    paint.shadowMap.needsUpdate = true
  }
  measure()
  return {
    scene,
    size(width: number, height: number) { [wide, tall] = [width, height]; measure() },
    /** Draws with less, or more, as one of SHARP. */
    sharpen(to: number) { level = to; measure() },
    /** `shade` says that something moved which throws a shadow. */
    draw(eye: Camera, shade: boolean) {
      if (shade) paint.shadowMap.needsUpdate = true
      paint.render(scene, eye)
    },
    /** The card gets its programs ready while the page goes on. Then everything there is, also what is hidden, is drawn
        once where nobody sees it, so that nothing is made ready in the middle of a movement. The programs come one after
        the other when `calm` is waited for in between, and in Firefox, which stands still when it gets all at once. */
    async ready(eye: Camera, calm?: () => Promise<void>) {
      await lit.draw(() => done(paint.getContext()))
      if (calm || !paint.extensions.has('KHR_parallel_shader_compile')) {
        const all: Object3D[] = []
        scene.traverse(one => { if ('material' in one) all.push(one) })
        for (const one of all) {
          const had = paint.info.programs!.length
          paint.compile(one, eye, scene)
          for (const made of paint.info.programs!.slice(had)) {
            await done(paint.getContext())
            await paint.compileAsync(one, eye, scene)
            // Its first question holds up the page for a moment. Asked in the first picture, all of them would come at once.
            made.getUniforms()
            await calm?.()
          }
        }
      }
      paint.compile(scene, eye)
      // Asked anything before it is done, a card that cannot say how far it is holds up the whole page.
      await done(paint.getContext())
      await paint.compileAsync(scene, eye)
      const hidden: Object3D[] = []
      scene.traverse(one => { if (!one.visible) { hidden.push(one); one.visible = true } })
      paint.shadowMap.needsUpdate = true
      paint.render(scene, eye)
      for (const one of hidden) one.visible = false
      await done(paint.getContext())
    },
    end() {
      emptied(scene)
      room.dispose()
      lit.dispose()
      paint.dispose()
      paint.forceContextLoss()
    },
  }
}

/** Waits until the picture card has done all it was told, and lets the page go on meanwhile. */
async function done(card: WebGLRenderingContext | WebGL2RenderingContext) {
  if (!('fenceSync' in card)) return
  const mark = card.fenceSync(card.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (!mark) return
  card.flush()
  for (const until = performance.now() + 8000; performance.now() < until && !card.isContextLost();) {
    await new Promise(ok => setTimeout(ok, 8))
    if (card.getSyncParameter(mark, card.SYNC_STATUS) === card.SIGNALED) break
  }
  card.deleteSync(mark)
}
