import { count, oneOf, onOff, type Simulation } from '../define.js'

const object = oneOf({ pencil: 'PENCIL', penguin: 'PENGUIN', star: 'STAR', arrow: 'ARROW' }, 'what stands in front of it', ({ model, choose }, name) => choose(model.opticalObjectChoiceProperty, name))
const rays = oneOf({ few: 'marginal', principal: 'principal', many: 'many', none: 'none' }, 'the rays that are drawn', ({ model }, name) => { model.raysTypeProperty.value = name })
const distance = count(40, 220, 'centimetres from the object to it', ({ model }, cm) => {
  for (const { positionProperty } of [model.framedScene.framedObject, model.arrowScene.arrowObject1]) {
    const { constructor: Point, y } = positionProperty.value
    positionProperty.value = new Point(-cm, y)
  }
})
const labels = onOff('every part has its name beside it', ({ tick }, on) => tick('Labels', on))

export const geometricOptics: Simulation = {
  title: 'Geometric Optics',
  file: { version: '1.3.14', sha256: '981f968d169cfe6e4afb47958c37db6ff5d54296ef26facdadd78d0084b6f2ed' },
  about: ['light', 'optics', 'lens', 'mirror', 'image', 'ray diagram', 'focal length', 'magnification', 'telescope', 'microscope'],
  shows: 'where a lens or a mirror puts an image, with its rays and focal points',
  screens: {
    lens: {
      n: 1, title: 'Lens',
      opens: 'a pencil, a converging lens and its rays. Drag the pencil nearer or farther, switch to a diverging lens, change the curve of the lens',
      set: {
        lens: oneOf({ converging: 'convex', diverging: 'concave' }, 'the lens', ({ model }, name) => { model.optic.opticSurfaceTypeProperty.value = name }),
        object,
        'focal-length': count(40, 120, 'centimetres from the lens to each yellow F', ({ model }, cm) => { model.optic.indirectFocalLengthModel.radiusOfCurvatureMagnitudeProperty.value = cm }),
        distance,
        rays,
        labels,
      },
    },
    mirror: {
      n: 2, title: 'Mirror',
      opens: 'a pencil, a concave mirror and its rays. Drag the pencil, switch to a convex or flat mirror',
      set: {
        mirror: oneOf({ concave: 'concave', convex: 'convex', flat: 'flat' }, 'the mirror', ({ model }, name) => { model.optic.opticSurfaceTypeProperty.value = name }),
        object,
        distance,
        rays,
        labels,
      },
    },
  },
}
