import { asMade, count, measured, oneOf, onOff, type Box, type Inside, type Simulation, type Stage } from '../../../core/simulation/define.js'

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
/** How high the tip of the object is, in cm. A frame hangs with its middle on the axis, so an image twice as tall still fits. */
const TIP = { frame: 28, arrow: 42 }
const distance = count(40, 220, 'the distance of the object', ({ model }, cm) => {
  for (const [{ positionProperty }, tip] of [[model.framedScene.framedObject, TIP.frame], [model.arrowScene.arrowObject1, TIP.arrow]] as const) {
    const { constructor: Point } = positionProperty.value
    positionProperty.value = new Point(-cm, tip)
  }
  // The largest glass there is, so the rays land on it.
  model.optic.diameterProperty.value = model.optic.diameterProperty.range.max
}, { look: at => Math.abs(pair(at).object.positionProperty.value.x), unit: ' cm', near: 2, called: ({ object }) => `The ${object}'s distance` })
const starts = { object: 'arrow', distance: 170, rays: 'principal', labels: false }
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
/** A frame, from the middle of what is in it: this far to each side, and up and down. */
const AROUND = { x: 42, y: 106 }
const EDGE = 16
const LETTER = 14
const layers = ({ view }: Inside) => view.children[1].children
/** In each scene of its names: the lens, the axis, F, F, 2F, 2F, and then the objects and images. */
const isF = (place: number) => place > 1 && place < 6

/** The bench with its rays, and an F under each focal point. `right` is how many focal lengths are seen behind the lens or the
 *  mirror: an object at 1.5 of them has its image at 3, and a mirror's is on its own side. */
const bench = (right: number, object: string): Stage => ({
  held: ['distance'],
  lacks: ({ words, set }) => /protractor|ruler|toolbox|\bmarkers?\b|\btick|radio|reset|check ?box|\bbuttons?\b|\bslider|\bmenu|\blist\b|\b(change|set|make|move|drag|slide)\b[^.]*\bcurvature|diameter|second (source|point)|light source/i.test(words)
    || (set.object === undefined && ['pencil', 'penguin', 'star'].some(thing => thing !== object && new RegExp(`\\b${thing}s?\\b`, 'i').test(words))),
  shows: inside => layers(inside).slice(0, 2),
  // Wide enough for the farthest the object goes, so moving it alone never moves the picture.
  frame: inside => {
    const { x, y } = layers(inside)[0].translation, far = Math.abs(inside.model.optic.focalLengthProperty.value)
    return { left: x - END, right: x + Math.min(END, UNITS * Math.min(far, FLAT) * right), top: y - HIGH, bottom: y + HIGH }
  },
  reaches: inside => {
    const { x, y } = layers(inside)[0].translation, { object, image } = pair(inside)
    const size = Math.abs(image.magnificationProperty.value), framed = inside.model.opticalObjectChoiceProperty.value.type !== 'arrow'
    const around = (part: Inside['model'], times: number): Box => {
      const at = part.positionProperty.value, middle = x + UNITS * at.x, tip = y - UNITS * at.y
      return framed
        ? { left: middle - AROUND.x * times, right: middle + AROUND.x * times, top: y - AROUND.y * times, bottom: y + AROUND.y * times }
        : { left: middle - EDGE, right: middle + EDGE, top: Math.min(y, tip) - EDGE, bottom: Math.max(y, tip) + EDGE }
    }
    const all = [around(object, 1)]
    if (Math.abs(image.positionProperty.value.x) < AT_ONCE_NOWHERE) all.push(around(image, size))
    const most = (side: keyof Box, pick: (...of: number[]) => number) => pick(...all.map(box => box[side]))
    return { left: most('left', Math.min), right: most('right', Math.max), top: most('top', Math.min), bottom: most('bottom', Math.max) }
  },
  grip: inside => {
    const { x, y } = layers(inside)[0].translation
    return { x: x + UNITS * pair(inside).object.positionProperty.value.x, y }
  },
  dress: (inside, { paper, ink, quiet, one, two }, px) => {
    const theirs = inside.names.geometricOptics.GOColors
    const wear = {
      screenBackgroundColor: paper, lensFill: one, lensStroke: one, mirrorBackingColor: one, mirrorReflectiveCoatingColor: inside.names.scenery.Color.interpolateRGBA(one, inside.names.scenery.Color.WHITE, 0.72),
      focalPointFill: ink, focalPointStroke: paper, twoFPointFill: ink, twoFPointStroke: paper, opticalAxisStroke: quiet, verticalAxisStroke: quiet,
      arrow1Fill: one, rays1Stroke: two, labelFill: ink,
    }
    for (const [name, colour] of Object.entries(wear)) theirs[`${name}Property`].value = colour
    const [drawn, names] = layers(inside), ray = theirs.rays1StrokeProperty
    const dressed = (part: Inside['view']) => {
      if (part.lineWidth !== undefined && part.stroke) part.lineWidth = px * (part.stroke === ray || part.stroke === two ? 2.5 : part.stroke === theirs.mirrorReflectiveCoatingColorProperty ? 4 : 1.5)
      if (part.image?.height > 400) part.image = framed(part.image, one, ink)
      // A line through the whole picture that says nothing.
      if (part.stroke === theirs.verticalAxisStrokeProperty && part.opacity < 1) part.visible = false
      // The arrows that say it can be dragged.
      if (asMade(part).fill === GREEN) { part.fill = one; part.stroke = null }
      part.children.forEach(dressed)
    }
    dressed(drawn)
    for (const scene of names.children) scene.children.forEach((name: Inside['view']) => {
      if (!name.visible || !name.opacity) return
      // PhET's pale box behind it is larger than the letter, and rubs out the rays.
      const [ground, words] = name.children
      ground.fill = paper
      ground.setRectBounds(words.bounds.eroded(1))
      const size = px * LETTER / 12, { centerX, top } = name
      if (Math.abs(name.getScaleVector().x - size) < 0.001) return
      name.setScaleMagnitude(size)
      name.centerX = centerX
      name.top = top
    })
  },
})
/** PhET's frame is a flat grey. Ours is the blue of the page, in the same light and shade; what is in the frame stays as it is. */
const painted = new WeakMap<object, string>()
const ours = new Map<string, HTMLCanvasElement>()
function framed(theirs: HTMLImageElement | HTMLCanvasElement, { r, g, b }: Inside['view'], ink: Inside['view']): HTMLImageElement | HTMLCanvasElement {
  const from = painted.get(theirs) ?? (theirs as HTMLImageElement).src, key = `${from}${r}${ink.r}`
  const done = ours.get(key)
  if (done) return done
  const source = originals.get(from) ?? theirs as HTMLImageElement
  originals.set(from, source)
  const canvas = Object.assign(document.createElement('canvas'), { width: source.width, height: source.height }), draw = canvas.getContext('2d')!
  draw.drawImage(source, 0, 0)
  const picture = draw.getImageData(0, 0, canvas.width, canvas.height), { data } = picture, { width, height } = canvas
  // It faces the way its higher side is not.
  const facesRight = data[(Math.round(height * 0.03) * width + Math.round(width * 0.08)) * 4 + 3]! > 0
  const dark = ink.r > 128, tone = [r, g, b].map(part => dark ? part + (255 - part) * 0.45 : part * 0.62)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const across = (facesRight ? x : width - 1 - x) / width, at = (y * width + x) * 4
    const over = (across - GLASS.left) / (GLASS.right - GLASS.left)
    if (across > GLASS.left && across < GLASS.right && y / height > GLASS.top + over * GLASS.falls && y / height < GLASS.bottom - over * GLASS.rises) continue
    const light = data[at]! / 204
    tone.forEach((part, i) => { data[at + i] = Math.min(255, light > 1 ? part + (255 - part) * (light - 1) * 2.2 : part * light) })
  }
  draw.putImageData(picture, 0, 0)
  painted.set(canvas, from)
  ours.set(key, canvas)
  return canvas
}
const originals = new Map<string, HTMLImageElement>()
/** Where the picture in the frame is, as parts of its width and height, and how much its top falls and its foot rises from
 *  the near side to the far one. */
const GLASS = { left: 0.197, right: 0.795, top: 0.102, falls: 0.079, bottom: 0.894, rises: 0.072 }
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
      stage: bench(3.2, 'arrow'), starts,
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
      opens: 'a pencil in a frame before a concave mirror, its rays and its image. Drag it nearer or farther, or type its distance. What else the goal asks for has a control under the picture',
      stage: bench(1.3, 'pencil'), starts: { ...starts, object: 'pencil' },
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
