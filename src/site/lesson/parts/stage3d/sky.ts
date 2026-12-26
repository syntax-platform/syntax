// The space behind the planet: pixel pictures, hung one behind the other. The camera moves among them, so
// the near ones pass the far ones.
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, MirroredRepeatWrapping, NearestFilter, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader, type PerspectiveCamera, type Texture } from 'three'
import { SKIES, type Sky } from './skies'

/** Shown as it was drawn, dot by dot. */
const dots = <T extends Texture>(one: T): T => {
  one.magFilter = one.minFilter = NearestFilter
  one.generateMipmaps = false
  one.colorSpace = SRGBColorSpace
  return one
}
const load = async (from: string) => dots(await new TextureLoader().loadAsync(from))
/** The pictures of a sky, in the order it hangs them. */
export const skyArt = (sky: Sky) => Promise.all(SKIES[sky].map(piece => load(piece.art)))

/** Hangs pictures square before the eye as it looks at rest, `far` behind what it looks at. Places are parts of the picture. */
export function hangerOf(eye: PerspectiveCamera, away: number) {
  const all = new Group()
  all.position.copy(eye.position)
  all.quaternion.copy(eye.quaternion)
  const tall = 2 * Math.tan((eye.fov * Math.PI) / 360)
  /** One pixel of the art is as large in every picture: this many to the height of the whole. */
  const PIXELS = 128
  /** What goes on to all sides is this many times as tall as its picture. */
  const TALL = 5
  const hang = (map: Texture, far: number, x: number, y: number, more: { times?: number; dim?: number; part?: readonly [number, number, number, number]; wide?: number; light?: string } = {}) => {
    const { width, height } = map.image as { width: number; height: number }
    const [l, t, r, b] = more.part ?? [0, 0, width, height]
    const by = ((tall * (away + far)) / PIXELS) * (more.times ?? 1)
    const form = new PlaneGeometry((r - l) * by * (more.wide ?? 1), (b - t) * by * (more.wide ? TALL : 1))
    if (more.part) form.getAttribute('uv').array.set([l / width, 1 - t / height, r / width, 1 - t / height, l / width, 1 - b / height, r / width, 1 - b / height])
    if (more.wide) {
      // It goes on to all sides, up and down in a mirror, so that no edge of it is ever seen.
      map.wrapS = RepeatWrapping
      map.wrapT = MirroredRepeatWrapping
      map.repeat.set(more.wide, TALL)
      map.offset.set(-(more.wide - 1) / 2, -(TALL - 1) / 2)
    }
    const mesh = new Mesh(form, new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: more.dim ?? 1, color: more.light ?? '#fff' }))
    mesh.position.set(x * tall * eye.aspect * (away + far) * 0.5, y * tall * (away + far) * 0.5, -(away + far))
    mesh.renderOrder = -100 - far
    all.add(mesh)
    return mesh
  }
  return { all, hang }
}

export function skyOf(sky: Sky, art: Texture[], eye: PerspectiveCamera, away: number) {
  const tall = 2 * Math.tan((eye.fov * Math.PI) / 360)
  const { all, hang } = hangerOf(eye, away)
  const pieces = SKIES[sky].map(({ far, x, y, moves, ...how }, i) => {
    const mesh = hang(art[i]!, away * far, x, y, how)
    return { mesh, moves, x: mesh.position.x, y: mesh.position.y }
  })
  const falling = hang(streak(), away * 4, 0, 0, { times: 0.55 })
  return {
    all,
    /** `ms` is how long somebody has looked. */
    drift(ms: number) {
      const t = ms / 1000
      // Now and then a star falls, each time somewhere else.
      const [turn, gone] = [Math.floor(t / 6.5), ((t % 6.5) - 2.6) / 0.7]
      falling.visible = gone > 0 && gone < 1
      if (falling.visible) {
        const from = ((turn * 0.618) % 1) * 1.1 - 0.35
        const place = tall * (away * 5) * 0.5
        falling.position.x = (from - gone * 0.42) * place * eye.aspect
        falling.position.y = (0.94 - gone * 0.3) * place
        ;(falling.material as MeshBasicMaterial).opacity = Math.sin(Math.PI * gone)
      }
      for (const { mesh, moves, x, y } of pieces) {
        if (moves === 'twinkles') (mesh.material as MeshBasicMaterial).opacity = 0.75 + Math.sin(t * 2.1) * 0.25
        else if (moves) {
          const [speed, spin] = moves
          mesh.position.set(x + Math.sin(t * speed * 9) * away * 0.16, y + Math.sin(t * speed * 13 + x) * away * 0.05, mesh.position.z)
          mesh.rotation.z = t * spin
        }
      }
    },
  }
}

/** A falling star in the dots of the pictures: a white head at the lower left, and a tail that goes blue. */
function streak() {
  const [w, h] = [26, 14]
  const sheet = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const ink = sheet.getContext('2d')!
  for (let i = 0; i < 24; i++) {
    ink.fillStyle = i < 2 ? '#ffffff' : i < 7 ? '#c9f4ff' : i < 14 ? 'rgb(90 200 255 / .8)' : 'rgb(60 120 230 / .5)'
    ink.fillRect(i, h - 2 - Math.floor(i / 2), i < 3 ? 2 : 1, i < 3 ? 2 : 1)
  }
  return dots(new CanvasTexture(sheet))
}
