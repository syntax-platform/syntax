import { oneOf, onOff, type Simulation } from '../../../core/simulation/define.js'

export const moleculesAndLight: Simulation = {
  title: 'Molecules and Light',
  file: { version: '1.5.30', sha256: '0d01ee9c285f73e01db364a402063dc61a3388ff3cdb394f22d9b08e2674f778' },
  about: ['climate', 'greenhouse', 'infrared', 'ultraviolet', 'atmosphere', 'global warming'],
  shows: 'which molecules in the air take in infrared, visible or ultraviolet light',
  screens: {
    light: {
      n: 1, title: 'Molecules and Light',
      opens: 'one carbon monoxide molecule and an infrared lamp, switched off. Press the lamp, change the kind of light, pick another molecule such as carbon dioxide or ozone',
      set: {
        molecule: oneOf({ 'carbon monoxide': 'SINGLE_CO_MOLECULE', nitrogen: 'SINGLE_N2_MOLECULE', oxygen: 'SINGLE_O2_MOLECULE', 'carbon dioxide': 'SINGLE_CO2_MOLECULE', methane: 'SINGLE_CH4_MOLECULE', water: 'SINGLE_H2O_MOLECULE', 'nitrogen dioxide': 'SINGLE_NO2_MOLECULE', ozone: 'SINGLE_O3_MOLECULE' }, 'the molecule in the light', ({ model, choose }, name) => choose(model.photonTargetProperty, name), ({ model }) => model.photonTargetProperty.value.name),
        light: oneOf({ microwave: '0', infrared: '1', visible: '2', ultraviolet: '3' }, 'the light', ({ model }, place) => { model.photonWavelengthProperty.value = model.photonWavelengthProperty.validValues[Number(place)] }, ({ model }) => String(model.photonWavelengthProperty.validValues.indexOf(model.photonWavelengthProperty.value))),
        lamp: onOff('the lamp is on', ({ model }, on) => { model.photonEmitterOnProperty.value = on }, ({ model }) => model.photonEmitterOnProperty.value),
      },
    },
  },
}
