// What shines in the rover: the light of a white room. It is three's own RoomEnvironment as three's PMREMGenerator blurs
// it (`fromScene(room, 0.04)`), kept as a picture, as working it out on a phone takes seconds. The picture has a row for
// each level of blur, 64 dots high and then half of that three times, with the six sides of the room beside each other.
// The room has no colour, so a dot is how bright it is: log2(1 + 8 x bright) / 10.
import { HalfFloatType, LinearMipmapLinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, TextureLoader, Vector4, WebGLCubeRenderTarget, type Texture, type WebGLRenderer } from 'three'
import picture from './room.webp'

/** What the shaders of three take the levels for: 256 dots, halved down to 8. The two largest are never seen sharp. */
const [LARGEST, LEVELS, KEPT] = [256, 6, 64]

export const roomArt = async () => {
  const one = await new TextureLoader().loadAsync(picture)
  one.flipY = one.generateMipmaps = false
  one.minFilter = one.magFilter
  return one
}
/** The light is there once it is drawn. `ready` is waited for between its program and its picture. */
export function roomOf(paint: WebGLRenderer, art: Texture) {
  const { width, height } = art.image as { width: number; height: number }
  const room = new WebGLCubeRenderTarget(LARGEST, { type: HalfFloatType, minFilter: LinearMipmapLinearFilter, generateMipmaps: false, depthBuffer: false })
  // Said as PMREMGenerator says it, or three would blur it again.
  for (let level = 0; level < LEVELS; level++) (room.texture.mipmaps as object[]).push({ width: LARGEST >> level, height: LARGEST >> level })
  ;(room.texture as { isPMREMTexture?: boolean }).isPMREMTexture = true
  const part = { value: new Vector4() }
  const sheet = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { art: { value: art }, part }, blending: NoBlending, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    // Half a dot from its edge, or its neighbour would shine in.
    fragmentShader: `varying vec2 at; uniform sampler2D art; uniform vec4 part;
      void main() { vec2 dot1 = part.xy + clamp(at * part.z, .5, part.z - .5); gl_FragColor = vec4(vec3((exp2(texture2D(art, dot1 / vec2(${width}., ${height}.)).r * 10.) - 1.) / 8.), 1.); }`,
  }))
  sheet.frustumCulled = false
  const [scene, eye] = [new Scene().add(sheet), new OrthographicCamera()]
  return {
    texture: room.texture,
    async draw(ready: () => Promise<void>) {
      paint.setRenderTarget(room)
      const made = paint.compileAsync(scene, eye)
      paint.setRenderTarget(null)
      await ready()
      await made
      for (let level = 0, y = 0, was = KEPT; level < LEVELS; level++) {
        const side = Math.min(KEPT, LARGEST >> level)
        if (side < was) { y += was; was = side }
        room.viewport.set(0, 0, LARGEST >> level, LARGEST >> level)
        for (let face = 0; face < 6; face++) {
          part.value.set(face * side, y, side, 0)
          paint.setRenderTarget(room, face, level)
          paint.render(scene, eye)
        }
      }
      paint.setRenderTarget(null)
      sheet.geometry.dispose()
      sheet.material.dispose()
    },
    dispose() { room.dispose() },
  }
}
