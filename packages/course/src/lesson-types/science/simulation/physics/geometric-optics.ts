import { asMade, count, measured, oneOf, onOff, type Inside, type Simulation, type Stage } from '../../../core/simulation/define.js'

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
const starts = { object: 'arrow', rays: 'principal', labels: false }
/** PhET is told how round the glass is: as many cm as the focal length for a lens, and twice as many for a mirror. */
const focal = (times: number) => count(40, 120, 'the focal length (from the middle to each F)', ({ model }, cm) => { model.optic.indirectFocalLengthModel.radiusOfCurvatureMagnitudeProperty.value = cm * times }, { look: ({ model }) => { const far = Math.abs(model.optic.focalLengthProperty.value); return far < AT_ONCE_NOWHERE ? far : null }, unit: ' cm', near: 2 })
const labels = onOff('every part has its name beside it', (inside, on) => {
  inside.tick('Labels', true)
  for (const scene of layers(inside)[1].children) scene.children.forEach((name: Inside['view'], place: number) => { if (!isF(place)) name.opacity = on ? 1 : 0 })
})


/** PhET draws 2 units for each cm, and its axis ends at this many from the middle. */
const UNITS = 2
const END = 512
/** A flat mirror has no focal length, so its bench is as wide as with this one. */
const FLAT = 80
const HIGH = 110
const LETTER = 14
const layers = ({ view }: Inside) => view.children[1].children
/** In each scene of its names: the lens, the axis, F, F, 2F, 2F, and then the objects and images. */
const isF = (place: number) => place > 1 && place < 6

/** The bench with its rays, and an F under each focal point. `right` is how many focal lengths are seen behind the lens or the
 *  mirror: an object at 1.5 of them has its image at 3, and a mirror's is on its own side. */
const bench = (right: number): Stage => ({
  held: ['distance'],
  shows: inside => layers(inside).slice(0, 2),
  frame: inside => {
    const { x, y } = layers(inside)[0].translation, focal = Math.min(Math.abs(inside.model.optic.focalLengthProperty.value), FLAT)
    const reach = (focals: number) => Math.min(END, UNITS * focal * focals)
    return { left: x - reach(3.2), right: x + reach(right), top: y - HIGH, bottom: y + HIGH }
  },
  dress: (inside, { paper, ink, quiet, one, two }, px) => {
    const theirs = inside.names.geometricOptics.GOColors
    const wear = {
      screenBackgroundColor: paper, lensFill: one, lensStroke: one, mirrorBackingColor: quiet, mirrorReflectiveCoatingColor: one,
      focalPointFill: ink, focalPointStroke: paper, twoFPointFill: ink, twoFPointStroke: paper, opticalAxisStroke: quiet, verticalAxisStroke: quiet,
      arrow1Fill: one, rays1Stroke: two, labelFill: ink,
    }
    for (const [name, colour] of Object.entries(wear)) theirs[`${name}Property`].value = colour
    const [drawn, names] = layers(inside), ray = theirs.rays1StrokeProperty
    const dressed = (part: Inside['view']) => {
      if (part.lineWidth !== undefined && part.stroke) part.lineWidth = px * (part.stroke === ray || part.stroke === two ? 2.5 : 1.5)
      // The arrows that say it can be dragged.
      if (asMade(part).fill === GREEN) { part.fill = one; part.stroke = null }
      part.children.forEach(dressed)
    }
    dressed(drawn)
    for (const scene of names.children) scene.children.forEach((name: Inside['view']) => {
      if (!name.visible || !name.opacity) return
      // PhET puts a pale box behind it, which rubs out the rays.
      name.children[0].fill = null
      const size = px * LETTER / 12, { centerX, top } = name
      if (Math.abs(name.getScaleVector().x - size) < 0.001) return
      name.setScaleMagnitude(size)
      name.centerX = centerX
      name.top = top
    })
  },
})
const GREEN = 'rgb( 0, 200, 0 )'

export const geometricOptics: Simulation = {
  title: 'Geometric Optics',
  file: { version: '1.3.14', sha256: '981f968d169cfe6e4afb47958c37db6ff5d54296ef26facdadd78d0084b6f2ed' },
  about: ['light', 'optics', 'lens', 'mirror', 'image', 'ray diagram', 'focal length', 'magnification', 'telescope', 'microscope'],
  shows: 'where a lens or a mirror puts an image, with its rays and focal points',
  screens: {
    lens: {
      n: 1, title: 'Lens',
      opens: 'an arrow in front of a converging lens, its rays and its image. Drag the arrow nearer or farther, or type its distance. What else the goal asks for has a control under the picture',
      stage: bench(3.2), starts,
      set: {
        lens: oneOf({ converging: 'convex', diverging: 'concave' }, 'the lens', ({ model }, name) => { model.optic.opticSurfaceTypeProperty.value = name }, ({ model }) => model.optic.opticSurfaceTypeProperty.value),
        object,
        'focal-length': focal(1),
        distance,
        rays,
        labels,
      },
      tells,
    },
    mirror: {
      n: 2, title: 'Mirror',
      opens: 'an arrow in front of a concave mirror, its rays and its image. Drag the arrow nearer or farther, or type its distance. What else the goal asks for has a control under the picture',
      stage: bench(1.3), starts,
      set: {
        mirror: oneOf({ concave: 'concave', flat: 'flat', convex: 'convex' }, 'the mirror', ({ model }, name) => { model.optic.opticSurfaceTypeProperty.value = name }, ({ model }) => model.optic.opticSurfaceTypeProperty.value),
        object,
        'focal-length': focal(2),
        distance,
        rays,
        labels,
      },
      tells,
    },
  },
}
