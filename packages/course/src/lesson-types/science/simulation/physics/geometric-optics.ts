import { count, measured, oneOf, onOff, type Inside, type Simulation } from '../../../core/simulation/define.js'

const object = oneOf({ pencil: 'PENCIL', penguin: 'PENGUIN', star: 'STAR', arrow: 'ARROW' }, 'what stands in front of it', ({ model, choose }, name) => choose(model.opticalObjectChoiceProperty, name))
const rays = oneOf({ few: 'marginal', principal: 'principal', many: 'many', none: 'none' }, 'the rays that are drawn', ({ model }, name) => { model.raysTypeProperty.value = name })
/** The object that is there, and its image. An arrow has a scene of its own. */
const pair = ({ model }: Inside) => (model.opticalObjectChoiceProperty.value.type === 'arrow'
  ? { object: model.arrowScene.arrowObject1, image: model.arrowScene.arrowImage1 } : { object: model.framedScene.framedObject, image: model.framedScene.framedImage1 })
/** Rays that leave side by side meet nowhere. */
const AT_ONCE_NOWHERE = 2000
const tells = {
  'image-distance': measured(0, AT_ONCE_NOWHERE, 'the distance of the image', at => { const far = Math.abs(pair(at).image.positionProperty.value.x); return far < AT_ONCE_NOWHERE ? far : null }, { unit: ' cm', near: 3 }),
  magnification: measured(0, 20, 'the size of the image', at => { const { value } = pair(at).image.magnificationProperty; return Number.isFinite(value) ? Math.abs(value) : null }, { unit: ' times the object', near: 0.05 }),
  image: oneOf({ real: 'real', virtual: 'virtual' }, 'the image', undefined, at => pair(at).image.opticalImageTypeProperty.value),
}
const distance = count(40, 220, 'the distance of the object', ({ model }, cm) => {
  for (const { positionProperty } of [model.framedScene.framedObject, model.arrowScene.arrowObject1]) {
    const { constructor: Point, y } = positionProperty.value
    positionProperty.value = new Point(-cm, y)
  }
}, { look: at => Math.abs(pair(at).object.positionProperty.value.x), unit: ' cm', near: 2 })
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
        lens: oneOf({ converging: 'convex', diverging: 'concave' }, 'the lens', ({ model }, name) => { model.optic.opticSurfaceTypeProperty.value = name }, ({ model }) => model.optic.opticSurfaceTypeProperty.value),
        object,
        'focal-length': count(40, 120, 'the focal length (from the lens to each yellow F)', ({ model }, cm) => { model.optic.indirectFocalLengthModel.radiusOfCurvatureMagnitudeProperty.value = cm }, { look: ({ model }) => Math.abs(model.optic.focalLengthProperty.value), unit: ' cm', near: 2 }),
        distance,
        rays,
        labels,
      },
      tells,
    },
    mirror: {
      n: 2, title: 'Mirror',
      opens: 'a pencil, a concave mirror and its rays. Drag the pencil, switch to a convex or flat mirror',
      set: {
        mirror: oneOf({ concave: 'concave', convex: 'convex', flat: 'flat' }, 'the mirror', ({ model }, name) => { model.optic.opticSurfaceTypeProperty.value = name }, ({ model }) => model.optic.opticSurfaceTypeProperty.value),
        object,
        distance,
        rays,
        labels,
      },
      tells,
    },
  },
}
