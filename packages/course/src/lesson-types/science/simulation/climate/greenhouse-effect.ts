import { count, measured, onOff, type Simulation } from '../../../core/simulation/define.js'

const sunlight = onOff('the sun is shining', ({ model }, on) => { model.sunEnergySource.isShiningProperty.value = on }, ({ model }) => model.sunEnergySource.isShiningProperty.value)
const gases = count(0, 100, 'the amount of greenhouse gas (out of the most)', ({ model }, percent) => { model.manuallyControlledConcentrationProperty.value = percent / 100 }, { look: ({ model }) => model.manuallyControlledConcentrationProperty.value * 100, unit: '%', near: 3 })
const tells = { temperature: measured(-60, 120, 'the temperature of the ground', ({ model }) => model.surfaceTemperatureCelsiusProperty.value, { unit: ' °C', near: 2 }) }

export const greenhouseEffect: Simulation = {
  title: 'Greenhouse Effect',
  file: { version: '1.3.9', sha256: '5b842c5ea7063f67c3716958ddba7109e58af714c73ed9831309bf52309807d2' },
  about: ['climate', 'greenhouse', 'global warming', 'carbon dioxide', 'atmosphere'],
  shows: 'sunlight coming in and infrared going out, and how greenhouse gases change the temperature',
  screens: {
    waves: {
      n: 1, title: 'Waves',
      opens: 'a landscape with a thermometer and no sunlight yet. Press Start Sunlight, then slide the greenhouse gases up or down',
      set: {
        gases,
        sunlight,
      },
      tells,
    },
    photons: {
      n: 2, title: 'Photons',
      opens: 'the same landscape with light as dots. Press Start Sunlight, then slide the greenhouse gases',
      set: {
        gases,
        sunlight,
      },
      tells,
    },
    layers: {
      n: 3, title: 'Layer Model',
      opens: 'bare ground and no air. Press Start Sunlight, then add layers that take in infrared',
      set: {
        layers: count(0, 3, 'the number of layers that take in infrared', ({ model }, layers) => { model.numberOfActiveAtmosphereLayersProperty.value = layers }, { look: ({ model }) => model.numberOfActiveAtmosphereLayersProperty.value }),
        sunlight,
      },
      tells,
    },
  },
}
