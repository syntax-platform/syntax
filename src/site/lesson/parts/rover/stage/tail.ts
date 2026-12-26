// The light a star leaves behind it: a band through the places where it just was, always turned to the eye.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three'

const [PIECES, EVERY] = [30, 13]
/** How long it is behind the star. */
export const TAIL = PIECES * EVERY
const light = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  vertexShader: 'attribute vec2 mark; varying vec2 at; void main() { at = mark; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 at;
    void main() {
      float over = 1. - at.x * at.x, left = 1. - at.y;
      gl_FragColor = vec4(mix(vec3(1., .5, .1), vec3(1., .93, .62), over * over * left), over * left * left * .95);
    }`,
})

export function tailOf() {
  const form = new BufferGeometry()
  const places = new BufferAttribute(new Float32Array((PIECES + 1) * 6), 3)
  form.setAttribute('position', places)
  form.setAttribute('mark', new BufferAttribute(new Float32Array(Array.from({ length: PIECES + 1 }, (_, i) => [-1, i / PIECES, 1, i / PIECES]).flat()), 2))
  form.setIndex(Array.from({ length: PIECES }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat())
  const mesh = new Mesh(form, light())
  mesh.frustumCulled = false
  mesh.visible = false
  const spots = Array.from({ length: PIECES + 2 }, () => new Vector3())
  const [along, look, side] = [new Vector3(), new Vector3(), new Vector3()]
  return {
    mesh,
    /** `at` says where the star was at a time, and `eye` is where it is seen from, both as the mesh's own places. `size` is how large it was. */
    show(ms: number, from: number, at: (ms: number, into: Vector3) => Vector3, size: (ms: number) => number, eye: Vector3) {
      spots.forEach((spot, i) => at(Math.max(from, ms - i * EVERY), spot))
      for (let i = 0; i <= PIECES; i++) {
        along.subVectors(spots[i]!, spots[i + 1]!)
        side.crossVectors(along, look.subVectors(eye, spots[i]!)).normalize().multiplyScalar(0.085 * size(ms - i * EVERY) * (1 - i / PIECES) ** 0.7)
        places.setXYZ(i * 2, spots[i]!.x - side.x, spots[i]!.y - side.y, spots[i]!.z - side.z)
        places.setXYZ(i * 2 + 1, spots[i]!.x + side.x, spots[i]!.y + side.y, spots[i]!.z + side.z)
      }
      places.needsUpdate = true
    },
  }
}
