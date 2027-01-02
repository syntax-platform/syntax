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
const angle = count(0, 85, 'the angle of the laser from the dashed line', ({ model }, degrees) => model.laser.setAngle(Math.PI / 2 + degrees * Math.PI / 180), { look: ({ model }) => Math.abs(model.laser.getAngle() * 180 / Math.PI - 90), unit: '°', near: 1 })
/** The beam that went through, once the laser is on. */
const through = ({ model }: Inside) => [...model.rays].find(({ rayType }: Inside['model']) => rayType === 'transmitted')
const inside = measured(0, 90, 'the angle of the beam under the line', at => {
  const beam = through(at)
  return beam ? Math.atan2(Math.abs(beam.tip.x - beam.tail.x), Math.abs(beam.tip.y - beam.tail.y)) * 180 / Math.PI : null
}, { unit: '°', near: 1 })
const goesThrough = isSo('light is getting through the line', at => (at.model.laser.onProperty.value ? Boolean(through(at)) : null))
/** What stands beside each angle that is marked. */
const numbers = ({ parts }: Inside) => parts(part => /\d\.\d.*°/.test(String(part.string ?? part.text ?? '')))
const NANOMETRE = 1e-9
const colour = count(380, 700, 'the wavelength (650 is red, 530 green, 450 blue)', ({ model }, nm) => { model.laser.wavelengthProperty.value = nm * NANOMETRE }, { look: ({ model }) => model.laser.wavelengthProperty.value / NANOMETRE, unit: ' nm', near: 10 })

/** Where the beam meets the line, in PhET's units, and how much is seen round it. */
const MEETS = { x: 388, y: 252 }
/** The two materials, the line between them, the beam and the laser, and the angles where a lesson turns them on. Its boxes,
 *  lists and tools are left out. A material is as deep in colour as it is slow for light. */
const bench: Stage = {
  held: ['angle'],
  shows: ({ view: { children } }) => [children[1], children[2].children[0], children[5], children[10], children[11].children[0], anglesIn(children)],
  frame: () => ({ left: MEETS.x - 270, right: MEETS.x + 210, top: MEETS.y - 290, bottom: MEETS.y + 140 }),
  dress: ({ model, view, names }, { paper, ink, quiet, one }, px) => {
    const { children } = view
    for (const [i, place] of ['topMediumProperty', 'bottomMediumProperty'].entries()) {
      const [fill] = children[1].children[i].children
      fill.fill = names.scenery.Color.interpolateRGBA(paper, one, Math.max(0, model[place].value.substance.indexOfRefractionForRedLight - 1) * 0.5)
      fill.stroke = null
    }
    const ours: Record<string, unknown> = { black: ink, white: paper, gray: quiet }
    const dressed = (part: Inside['view']) => {
      const { fill, stroke } = asMade(part)
      if (stroke) { part.stroke = ours[stroke] ?? stroke; part.lineWidth = px * 1.5 }
      if (ours[fill]) part.fill = ours[fill]
      part.children.forEach(dressed)
    }
    for (const part of [children[2].children[0], children[11].children[0], anglesIn(children)]) dressed(part)
    for (const number of anglesIn(children).children.filter((part: Inside['view']) => part.fill)) number.setScaleMagnitude(Math.min(1.4, Math.max(1, px * 1.1)))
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
      tells: { 'angle-under': inside, 'goes-through': goesThrough },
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
      opens: 'a laser in air aimed at glass, switched on. Drag it to change its angle, or type the angle. What else the goal asks for, such as a material or the colour, has a control under the picture',
      stage: bench, starts,
      set: {
        above,
        below,
        angle,
        colour,
        angles: onOff('the angles are written beside the beam', ({ model }, on) => { model.showAnglesProperty.value = on }),
        laser,
      },
      tells: { 'angle-under': inside, 'goes-through': goesThrough },
      numbers,
      hide: {
        materials,
        tools: { says: 'the protractor and the meters', find: ({ view }) => view.toolbox },
      },
    },
  },
}
