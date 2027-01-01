import { count, onOff, type Simulation } from '../define.js'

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
        left: count(0, 200, 'particles on the left', ({ model }, many) => { model.particleSystem.particle1Settings.numberOfParticlesProperty.value = many }),
        right: count(0, 200, 'particles on the right', ({ model }, many) => { model.particleSystem.particle2Settings.numberOfParticlesProperty.value = many }),
        data: onOff('the count on each side is shown', ({ view }, on) => { view.viewProperties.dataExpandedProperty.value = on }),
      },
    },
  },
}
