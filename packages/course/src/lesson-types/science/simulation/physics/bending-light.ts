import { asMade, count, counted, isSo, measured, oneOf, onOff, type Inside, type Simulation, type Stage } from '../../../core/simulation/define.js'

const MATERIALS = { air: 'Air', water: 'Water', glass: 'Glass' }
/** PhET keeps its materials in the list under each box. */
const material = (place: 'topMediumProperty' | 'bottomMediumProperty' | 'environmentMediumProperty' | 'prismMediumProperty', says: string) =>
  oneOf(MATERIALS, says, ({ model, parts }, name) => {
    const item = parts(part => part.item?.value?.indexForRed && String(part.item.value.nameProperty?.value).includes(name))[0].item.value
    const { constructor: Medium, shape } = model[place].value
    model[place].value = new Medium(shape, item, model.mediumColorFactory.getColor(item.indexForRed))
  }, ({ model }) => Object.values(MATERIALS).find(name => String(model[place].value.substance?.nameProperty.value).includes(name)) ?? null)
const above = material('topMediumProperty', 'the material over the line')
const below = material('bottomMediumProperty', 'the material under the line')
const materials = { says: 'the boxes that change the materials', find: ({ view }: Inside) => [view.topMediumControlPanel, view.bottomMediumControlPanel], holds: ['above', 'below'] }
const laser = onOff('the laser is on', ({ model }, on) => { model.laser.onProperty.value = on }, ({ model }) => model.laser.onProperty.value)
const angle = count(0, 85, 'the angle of the laser from the dashed line', ({ model }, degrees) => model.laser.setAngle(Math.PI / 2 + degrees * Math.PI / 180), { look: ({ model }) => Math.abs(model.laser.getAngle() * 180 / Math.PI - 90), unit: '°', near: 1, called: () => "The laser's angle" })
/** The beam that went through, once the laser is on. */
const through = ({ model }: Inside) => [...model.rays].find(({ rayType }: Inside['model']) => rayType === 'transmitted')
const inside = measured(0, 90, 'the angle of the beam under the line', at => {
  const beam = through(at)
  return beam ? Math.atan2(Math.abs(beam.tip.x - beam.tail.x), Math.abs(beam.tip.y - beam.tail.y)) * 180 / Math.PI : null
}, { unit: '°', near: 1 })
const goesThrough = isSo('light is getting through the line', at => (at.model.laser.onProperty.value ? Boolean(through(at)) : null))
/** How many times slower light is in it than in empty space. */
const INDEX: Readonly<Record<string, number>> = { air: 1, water: 1.333, glass: 1.5 }
const indexOf = ({ model }: Inside, place: string): number => model[place].value.substance.indexOfRefractionForRedLight
const DEGREES = 180 / Math.PI
/** Somebody who worked out 41.8° has found it, and so has somebody who set 42°. */
const ROUNDED = 0.1
const limit = {
  ...isSo('the laser is at the smallest whole angle where no light gets through (from glass or water into something faster)', at => {
    const edge = Math.asin(indexOf(at, 'bottomMediumProperty') / indexOf(at, 'topMediumProperty')) * DEGREES, now = Math.abs(at.model.laser.getAngle() * DEGREES - 90)
    return at.model.laser.onProperty.value ? now > edge - ROUNDED && now < Math.floor(edge) + 1 + ROUNDED : null
  }),
  never: ({ above = 'air', below }: Readonly<Record<string, unknown>>) => (INDEX[String(above)]! > (INDEX[String(below)] ?? 0) && below !== undefined ? undefined : 'Light is kept in only on its way from a slower material into a faster one. Set "above" to "glass" or "water", and "below" to "air".'),
  misses: (now: Readonly<Record<string, unknown>>) => {
    const { angle, below, 'angle-under': out } = now
    if (typeof angle !== 'number') return undefined
    const at = Number(angle.toFixed(1))
    return typeof out === 'number' ? `At ${at}° light still gets out, at ${Math.round(out)}° in the ${String(below)}.` : `No light gets out at ${at}°, and none at ${Math.ceil(at) - 1}° either.`
  },
}
/** What stands beside each angle that is marked. */
const numbers = ({ parts }: Inside) => parts(part => /\d\.\d.*°/.test(String(part.string ?? part.text ?? '')))
const NANOMETRE = 1e-9
const colour = count(380, 700, 'the wavelength (650 is red, 530 green, 450 blue)', ({ model }, nm) => { model.laser.wavelengthProperty.value = nm * NANOMETRE }, { look: ({ model }) => model.laser.wavelengthProperty.value / NANOMETRE, unit: ' nm', near: 10 })

/** Where the beam meets the line, in PhET's units, and how much is seen round it. */
const MEETS = { x: 388, y: 252 }
/** From there to the front of the laser, and to the middle of it. */
const FRONT = 165
const HELD = 206
const ENDLESS = 2000
const HAND = 13
/** Room round the laser for a finger. */
const FINGER = 14
/** So much of it that the laser is still seen round it on a small phone. */
const MOST = 17
/** A beam with little light in it is still a beam. */
const FAINTEST = 0.2
const LETTER = 17
/** From there to the number of an angle. */
const MARK = 84
const AT_RIGHT = Math.PI / 2
interface Ours { beams: Record<string, Inside['view']>; handle: Inside['view']; names: Inside['view'][] }
const added = new WeakMap<object, Ours>()
/** PhET paints its beams on a picture of their own, so none can be left out or made as thick as the page needs. These lie where its own are. */
function ours({ view: { children }, names: { scenery: { Circle, Font, Line, Text } } }: Inside): Ours {
  const has = added.get(children[2])
  if (has) return has
  const beam = () => new Line(0, 0, 0, 0, { pickable: false }), write = () => new Text('', { font: new Font({ family: 'Arial', size: LETTER }), pickable: false })
  const made = { beams: { incident: beam(), reflected: beam(), transmitted: beam() }, handle: new Circle(1, { pickable: false }), names: [write(), write()] }
  for (const part of [...Object.values(made.beams), ...made.names]) children[2].addChild(part)
  // Over the laser, which is a part of its own that turns.
  children[11].addChild(made.handle)
  added.set(children[2], made)
  return made
}
/** What becomes of the light is what is asked, so it is worked out before it is seen. */
const isSeen = (inside: Inside) => ['angle-under', 'goes-through', 'limit'].every(inside.seen)

/** The two materials, the line between them, the beam and the laser, and the angles where a lesson turns them on. Its boxes,
 *  lists and tools are left out. A material is as deep in colour as it is slow for light. */
const bench: Stage = {
  held: ['angle'],
  lacks: ({ words }) => /protractor|ruler|toolbox|\btick|radio|reset|check ?box|\bbuttons?\b|\bintensity\b|\bslider|\bmenu|\blist\b|\bwave (view|mode)\b|\b(turn|switch) (it|the (laser|light|beam)) (on|off)\b|\b(turn|switch) (on|off)\b/i.test(words) || /\bWave\b/.test(words),
  shows: ({ view: { children } }) => [children[1], children[2].children[0], children[10], children[11].children[0], anglesIn(children)],
  frame: () => ({ left: MEETS.x - 245, right: MEETS.x + 215, top: MEETS.y - 245, bottom: MEETS.y + 165 }),
  dress: (inside, { paper, ink, quiet, one }, px) => {
    const { model, view, names: { scenery: { Color }, kite: { Shape } } } = inside, { children } = view, seen = isSeen(inside), on = model.laser.onProperty.value
    const { beams, handle, names } = ours(inside), written = Math.max(px, 1)
    for (const [i, place] of (['topMediumProperty', 'bottomMediumProperty'] as const).entries()) {
      const [fill] = children[1].children[i].children
      fill.fill = Color.interpolateRGBA(paper, one, Math.max(0, indexOf(inside, place) - 1) * 0.5)
      fill.stroke = null
      const name = names[i]!, is = Object.values(MATERIALS).find(one => String(model[place].value.substance.nameProperty.value).includes(one)) ?? ''
      if (name.string !== is) name.string = is
      name.fill = ink
      name.setScaleMagnitude(written)
      name.left = view.visibleBoundsProperty.value.minX + 14 * px
      name[i ? 'top' : 'bottom'] = MEETS.y + (i ? 8 : -8) * px
    }
    const theirs: Record<string, unknown> = { black: ink, white: paper, gray: quiet }
    const dressed = (part: Inside['view']) => {
      const { fill, stroke } = asMade(part)
      if (stroke) { part.stroke = theirs[stroke] ?? stroke; part.lineWidth = px * 1.5 }
      if (theirs[fill]) part.fill = theirs[fill]
      part.children.forEach(dressed)
    }
    for (const part of [children[2].children[0], children[11].children[0], anglesIn(children)]) dressed(part)

    for (const beam of Object.values(beams)) beam.visible = false
    for (const { rayType, tail, tip, powerFraction, color } of model.rays) {
      const beam = beams[rayType], far = Math.hypot(tip.x - tail.x, tip.y - tail.y)
      if (!beam || !far || (rayType !== 'incident' && !seen)) continue
      const x = (tip.x - tail.x) / far, y = (tail.y - tip.y) / far
      beam.visible = true
      if (rayType === 'incident') beam.setLine(MEETS.x - x * FRONT, MEETS.y - y * FRONT, MEETS.x, MEETS.y)
      else beam.setLine(MEETS.x, MEETS.y, MEETS.x + x * ENDLESS, MEETS.y + y * ENDLESS)
      beam.stroke = color
      beam.opacity = FAINTEST + (1 - FAINTEST) * Math.sqrt(powerFraction)
      beam.lineWidth = px * 3
    }

    // Its red button turned the laser off in the middle of a pull.
    const laser = children[10].children[0], turned = model.laser.getAngle()
    laser.children[2].visible = !on
    handle.visible = on
    handle.radius = Math.min(HAND * px, MOST)
    laser.touchArea = laser.localBounds.dilated(FINGER * px)
    handle.fill = one
    handle.stroke = paper
    handle.lineWidth = px * 3
    handle.x = MEETS.x + HELD * Math.cos(turned)
    handle.y = MEETS.y - HELD * Math.sin(turned)

    const [arc, arcThrough, came, back, went] = anglesIn(children).children
    arc.clipArea = seen ? null : Shape.rect(MEETS.x - MARK, MEETS.y - MARK, MARK, MARK)
    came.opacity = 1
    arcThrough.opacity = went.opacity = back.opacity = seen ? 1 : 0
    // Each number stands between its beam and the dashed line, or past the beam where that is too narrow for it.
    const ray = (type: string) => [...model.rays].find(({ rayType }: Inside['model']) => rayType === type)
    for (const [number, type, across, down] of [[came, 'incident', -1, -1], [back, 'reflected', 1, -1], [went, 'transmitted', 1, 1]] as const) {
      const beam = ray(type)
      if (!beam) continue
      const [ground, words] = number.children, from = Math.atan2(Math.abs(beam.tip.x - beam.tail.x), Math.abs(beam.tip.y - beam.tail.y))
      ground.visible = false
      words.fill = ink
      number.setScaleMagnitude(written * LETTER / parseFloat(words.fontSize))
      const half = number.width / 2 + 5 * px, turn = MARK * Math.sin(from / 2) >= half ? from / 2 : Math.min(AT_RIGHT, from + Math.asin(half / MARK))
      number.centerX = MEETS.x + across * MARK * Math.sin(turn)
      number.centerY = MEETS.y + down * MARK * Math.cos(turn)
    }
  },
}
/** PhET shows them itself once they are turned on. */
const anglesIn = (children: Inside['view']): Inside['view'] => children[11].children[1]
const starts = { laser: true }

export const bendingLight: Simulation = {
  title: 'Bending Light',
  file: { version: '1.2.3', sha256: '351a9f9b2ab038ddb4d2a58cf59ac138b31a534b2a3a5634a9b97f9bef147fee' },
  about: ['light', 'optics', 'refraction', 'prism', 'lens', 'reflection', 'dispersion', 'snell'],
  shows: 'light bending as it goes from one material into another, its angles, and a prism splitting white light',
  screens: {
    intro: {
      n: 1, title: 'Intro',
      opens: 'a laser in air aimed at water, switched on. Drag it to change its angle, or type the angle. What else the goal asks for, such as a material, has a control under the picture',
      stage: bench, starts,
      set: {
        above,
        below,
        angle,
        laser,
      },
      tells: { 'angle-under': inside, 'goes-through': goesThrough, limit },
      numbers,
      hide: {
        materials,
        tools: { says: 'the protractor and the light meter', find: ({ view }) => view.toolbox },
        view: { says: 'the choice of ray or wave', find: ({ panel }) => panel('Ray', 'Wave') },
      },
    },
    prisms: {
      n: 2, title: 'Prisms',
      opens: 'a laser in air and a row of glass shapes, none placed. Drag a shape into the beam; the third lamp button makes the light white',
      set: {
        outside: material('environmentMediumProperty', 'the material round the shapes'),
        shapes: material('prismMediumProperty', 'the material of the shapes'),
        light: oneOf({ 'one colour': '0', 'many rays': '1', white: '2' }, 'the light of the laser', ({ parts }, place) => {
          const lamp = parts(part => 'interactionStateProperty' in part && 'property' in part)[Number(place)]
          lamp.property.value = lamp.value
        }, ({ parts }) => String(parts(part => 'interactionStateProperty' in part && 'property' in part).slice(0, 3).findIndex(lamp => lamp.property.value === lamp.value))),
        colour,
        laser,
      },
      tells: { placed: counted(0, 30, 'the number of shapes placed', ({ model }) => model.prisms.length) },
      hide: {
        outside: { says: 'the box that changes what is round the shapes', find: ({ panel }) => panel('Environment', 'Index of Refraction'), holds: ['outside'] },
      },
    },
    tools: {
      n: 3, title: 'More Tools',
      opens: 'a laser in air aimed at glass, switched on. Drag it to change its angle, or type the angle. What else the goal asks for, such as a material or the colour, has a control under the picture. What becomes of the light is hidden while the laser is turned, and shown on Check, where the goal asks for it. For example, "limit" asks for the first whole angle that lets no light out of glass into air',
      stage: bench, starts,
      set: {
        above,
        below,
        angle,
        colour,
        angles: onOff('the angles are written beside the beam', ({ model }, on) => { model.showAnglesProperty.value = on }),
        laser,
      },
      tells: { 'angle-under': inside, 'goes-through': goesThrough, limit },
      numbers,
      hide: {
        materials,
        tools: { says: 'the protractor and the meters', find: ({ view }) => view.toolbox },
      },
    },
  },
}
