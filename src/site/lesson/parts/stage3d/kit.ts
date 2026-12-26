// Things are built from many small parts, each with its colour in its corners, so that a whole thing is drawn in one or
// two strokes and nearly everything shares one program of the picture card. An old phone feels both.
import { BufferAttribute, CanvasTexture, Color, Material, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, Quaternion, Texture, Vector3, type BufferGeometry, type Object3D } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** A smooth shell that shines. What a part is coloured comes from the part. */
export const shell = (more: object = {}) => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25, ...more })
/** Everything else. It has the least bit of a coat, so that it needs no program of its own. */
export const matte = (more: object = {}) => shell({ roughness: 0.75, clearcoat: 1e-4, ...more })
/** What is bright by itself. */
export const bright = (color = '#ffffff') => new MeshBasicMaterial({ vertexColors: true, color })

const ink = new Color()
/** A form with one colour in all its corners. */
export function tinted(from: BufferGeometry, colour = '#ffffff', x = 0, y = 0, z = 0): BufferGeometry {
  const form = from.index ? from.toNonIndexed() : from.clone()
  form.deleteAttribute('uv')
  const count = form.getAttribute('position').count
  const held = new Float32Array(count * 3)
  ink.set(colour)
  for (let i = 0; i < count; i++) ink.toArray(held, i * 3)
  form.setAttribute('color', new BufferAttribute(held, 3))
  return form.translate(x, y, z)
}
export function joined(forms: BufferGeometry[], material: Material, casts = true): Mesh {
  const mesh = new Mesh(mergeGeometries(forms), material)
  mesh.castShadow = casts
  mesh.receiveShadow = true
  for (const one of forms) one.dispose()
  return mesh
}
/** Gives back all that a thing holds on the picture card, its pictures only when nobody else shows them. */
export function emptied(all: Object3D, pictures = true) {
  all.traverse(one => {
    const { geometry, material } = one as Partial<Mesh>
    geometry?.dispose()
    for (const of of [material ?? []].flat()) {
      if (pictures) for (const held of Object.values(of)) if (held instanceof Texture) held.dispose()
      of.dispose()
    }
    ;(one as { dispose?(): void }).dispose?.()
  })
}
/** A soft round light. */
export function haze() {
  const sheet = Object.assign(document.createElement('canvas'), { width: 64, height: 64 })
  const ink = sheet.getContext('2d')!
  const fade = ink.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [at, how] of [[0, 1], [0.25, 0.55], [0.6, 0.14], [1, 0]] as const) fade.addColorStop(at, `rgb(255 255 255 / ${how})`)
  ink.fillStyle = fade
  ink.fillRect(0, 0, 64, 64)
  return new CanvasTexture(sheet)
}
const [middle, large, turned] = [new Vector3(), new Vector3(), new Quaternion()]
/** A light that always faces whoever looks. It is drawn as the pictures of the sky are, where a Sprite needs a program of its own. */
export function glowing(map: Texture, color: string, opacity = 1): Mesh<PlaneGeometry, MeshBasicMaterial> {
  const one = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, color, opacity, transparent: true, depthWrite: false, toneMapped: false, fog: false }))
  one.onBeforeRender = (_, __, eye) => {
    middle.setFromMatrixPosition(one.matrixWorld)
    large.setFromMatrixScale(one.matrixWorld)
    one.matrixWorld.compose(middle, eye.getWorldQuaternion(turned), large)
  }
  return one
}
