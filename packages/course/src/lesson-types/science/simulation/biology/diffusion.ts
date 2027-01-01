import { count, counted, isSo, onOff, type Inside, type Simulation } from '../../../core/simulation/define.js'

/** All the particles in one half now, of both kinds. */
const now = (side: 'left' | 'right') => counted(0, 400, `the number of particles on the ${side} now`, ({ model }: Inside) =>
  model[`${side}Data`].numberOfParticles1Property.value + model[`${side}Data`].numberOfParticles2Property.value)

export const diffusion: Simulation = {
  title: 'Diffusion',
  file: { version: '1.1.5', sha256: 'a68e849f5b254428a48db9ef5746d926e8b2829caa0c543973a3487dafc4cc1a' },
  about: ['diffusion', 'osmosis', 'concentration', 'cell membrane'],
  shows: 'particles spreading from where there are many to where there are few',
  screens: {
    diffusion: {
      n: 1, title: 'Diffusion',
      opens: 'an empty box with a divider. Add particles on each side, then press Remove Divider',
      set: {
        left: count(0, 200, 'the number of particles put in on the left', ({ model }, many) => { model.particleSystem.particle1Settings.numberOfParticlesProperty.value = many }, { look: ({ model }) => model.particleSystem.particle1Settings.numberOfParticlesProperty.value }),
        right: count(0, 200, 'the number of particles put in on the right', ({ model }, many) => { model.particleSystem.particle2Settings.numberOfParticlesProperty.value = many }, { look: ({ model }) => model.particleSystem.particle2Settings.numberOfParticlesProperty.value }),
        data: onOff('the count on each side is shown', ({ view }, on) => { view.viewProperties.dataExpandedProperty.value = on }),
      },
      tells: { 'left-now': now('left'), 'right-now': now('right'), open: isSo('the divider is gone', ({ model }) => !model.container.isDividedProperty.value) },
    },
  },
}
