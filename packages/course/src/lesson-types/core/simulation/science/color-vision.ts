import { count, oneOf, onOff, type Simulation } from '../define.js'

const shine = (colour: 'red' | 'green' | 'blue') => count(0, 100, `how bright the ${colour} lamp is, in percent`, ({ model }, percent) => { model[`${colour}IntensityProperty`].value = percent })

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
        light: oneOf({ white: 'white', 'one colour': 'colored' }, 'the light of the lamp', ({ model }, name) => { model.lightTypeProperty.value = name }),
        colour: count(380, 780, 'the wavelength of the lamp in nanometres, when it has one colour: 650 is red, 530 green, 450 blue', ({ model }, nm) => { model.flashlightWavelengthProperty.value = nm }),
        filter: onOff('the filter is in the beam', ({ model }, on) => { model.filterVisibleProperty.value = on }),
        'filter-colour': count(380, 780, 'the wavelength the filter lets through, in nanometres', ({ model }, nm) => { model.filterWavelengthProperty.value = nm }),
        lamp: onOff('the lamp is on', ({ model }, on) => { model.flashlightOnProperty.value = on }),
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
    },
  },
}
