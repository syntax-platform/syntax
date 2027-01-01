import { count, oneOf, onOff, type Simulation } from '../../../core/simulation/define.js'

/** A colour in the word a person has for it. Each light is there or not from about a third of its strength. */
const PER_LAMP: Record<string, string> = { '000': 'black', '100': 'red', '010': 'green', '001': 'blue', '110': 'yellow', '101': 'magenta', '011': 'cyan', '111': 'white' }
const sees = oneOf(Object.fromEntries(Object.values(PER_LAMP).map(name => [name, name])), 'the colour the person sees', undefined, ({ model }) => {
  const { r, g, b, a } = model.perceivedColorProperty.value
  const most = Math.max(r, g, b)
  return PER_LAMP[most * a < 40 ? '000' : [r, g, b].map(one => (one > most * 0.6 ? 1 : 0)).join('')]!
})
const shine = (colour: 'red' | 'green' | 'blue') => count(0, 100, `the brightness of the ${colour} lamp`, ({ model }, percent) => { model[`${colour}IntensityProperty`].value = percent }, { look: ({ model }) => model[`${colour}IntensityProperty`].value, unit: '%', near: 3 })

export const colorVision: Simulation = {
  title: 'Color Vision',
  file: { version: '1.3.4', sha256: '843b1adda1b0a97451c1a3d5edf186a02f6c4c5b24e1c5472aaacae812018a59' },
  about: ['light', 'optics', 'colour', 'color', 'vision', 'eye', 'filter'],
  shows: 'which colour a person sees when lights of several colours mix, or light goes through a filter',
  screens: {
    bulb: {
      n: 1, title: 'Single Bulb',
      opens: 'a person looking at one lamp, switched off, with a filter to slide in. Press the red button, change the colour of the lamp and of the filter',
      set: {
        light: oneOf({ white: 'white', 'one colour': 'colored' }, 'the light of the lamp', ({ model }, name) => { model.lightTypeProperty.value = name }, ({ model }) => model.lightTypeProperty.value),
        colour: count(380, 780, 'the wavelength of the lamp (when it has one colour: 650 is red, 530 green, 450 blue)', ({ model }, nm) => { model.flashlightWavelengthProperty.value = nm }, { look: ({ model }) => model.flashlightWavelengthProperty.value, unit: ' nm', near: 10 }),
        filter: onOff('the filter is in the beam', ({ model }, on) => { model.filterVisibleProperty.value = on }, ({ model }) => model.filterVisibleProperty.value),
        'filter-colour': count(380, 780, 'the wavelength the filter lets through', ({ model }, nm) => { model.filterWavelengthProperty.value = nm }, { look: ({ model }) => model.filterWavelengthProperty.value, unit: ' nm', near: 10 }),
        lamp: onOff('the lamp is on', ({ model }, on) => { model.flashlightOnProperty.value = on }, ({ model }) => model.flashlightOnProperty.value),
      },
    },
    rgb: {
      n: 2, title: 'RGB Bulbs',
      opens: 'a person looking at a red, a green and a blue lamp, all at 0%. Slide each one up and see the colour they see',
      set: {
        red: shine('red'),
        green: shine('green'),
        blue: shine('blue'),
      },
      tells: { sees },
    },
  },
}
