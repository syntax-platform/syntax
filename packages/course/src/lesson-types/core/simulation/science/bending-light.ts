import { count, oneOf, onOff, type Inside, type Simulation } from '../define.js'

/** PhET keeps its materials in the list under each box. */
const material = (place: 'topMediumProperty' | 'bottomMediumProperty' | 'environmentMediumProperty' | 'prismMediumProperty', says: string) =>
  oneOf({ air: 'Air', water: 'Water', glass: 'Glass' }, says, ({ model, parts }, name) => {
    const item = parts(part => part.item?.value?.indexForRed && String(part.item.value.nameProperty?.value).includes(name))[0].item.value
    const { constructor: Medium, shape } = model[place].value
    model[place].value = new Medium(shape, item, model.mediumColorFactory.getColor(item.indexForRed))
  })
const above = material('topMediumProperty', 'what is over the line')
const below = material('bottomMediumProperty', 'what is under the line')
const materials = { says: 'the boxes that change the materials', find: ({ view }: Inside) => [view.topMediumControlPanel, view.bottomMediumControlPanel] }
const laser = onOff('the laser is on', ({ model }, on) => { model.laser.onProperty.value = on })
const angle = count(0, 85, 'degrees between the laser and the dashed line', ({ model }, degrees) => model.laser.setAngle(Math.PI / 2 + degrees * Math.PI / 180))
const NANOMETRE = 1e-9
const colour = count(380, 700, 'the wavelength in nanometres: 650 is red, 530 green, 450 blue', ({ model }, nm) => { model.laser.wavelengthProperty.value = nm * NANOMETRE })

export const bendingLight: Simulation = {
  title: 'Bending Light',
  file: { version: '1.2.3', sha256: '351a9f9b2ab038ddb4d2a58cf59ac138b31a534b2a3a5634a9b97f9bef147fee' },
  about: ['light', 'optics', 'refraction', 'prism', 'lens', 'reflection', 'dispersion', 'snell'],
  shows: 'light bending as it goes from one material into another, its angles, and a prism splitting white light',
  screens: {
    intro: {
      n: 1, title: 'Intro',
      opens: 'a laser in air aimed at water, switched off. Press its red button, drag it to change the angle, pick Glass for either material, drag out the protractor',
      set: {
        above,
        below,
        angle,
        laser,
      },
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
        outside: material('environmentMediumProperty', 'what is round the shapes'),
        shapes: material('prismMediumProperty', 'what the shapes are made of'),
        light: oneOf({ 'one colour': '0', 'many rays': '1', white: '2' }, 'the light of the laser', ({ parts }, place) => {
          const lamp = parts(part => 'interactionStateProperty' in part && 'property' in part)[Number(place)]
          lamp.property.value = lamp.value
        }),
        colour,
        laser,
      },
      hide: {
        outside: { says: 'the box that changes what is round the shapes', find: ({ panel }) => panel('Environment', 'Index of Refraction') },
      },
    },
    tools: {
      n: 3, title: 'More Tools',
      opens: 'a laser in air aimed at glass, switched off. Change its colour and both materials, tick Angles, measure with the protractor',
      set: {
        above,
        below,
        colour,
        angle,
        angles: onOff('the angles are written beside the beam', ({ model }, on) => { model.showAnglesProperty.value = on }),
        laser,
      },
      hide: {
        materials,
        tools: { says: 'the protractor and the meters', find: ({ view }) => view.toolbox },
      },
    },
  },
}
