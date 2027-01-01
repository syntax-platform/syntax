import { count, measured, oneOf, onOff, type Simulation } from '../../../core/simulation/define.js'

export const trigTour: Simulation = {
  title: 'Trig Tour',
  file: { version: '1.1.5', sha256: '28e39fead6be4fb2bb2dfd66987b9bd092def6a78af9cf7032bb8e04fb6fa477' },
  about: ['trigonometry', 'trig', 'sine', 'cosine', 'tangent', 'unit circle'],
  shows: 'sine, cosine and tangent as a point goes round the unit circle',
  screens: {
    tour: {
      n: 1, title: 'Trig Tour',
      opens: 'a point at 0 degrees on the unit circle, with its cosine and the graph. Drag the point round, and pick sin or tan',
      set: {
        angle: count(-360, 360, 'the angle', ({ model }, degrees) => { model.setFullAngleInRadians(degrees * Math.PI / 180) }, { look: ({ model }) => model.getFullAngleInDegrees(), unit: '°', near: 1 }),
        graph: oneOf({ cos: 'cos', sin: 'sin', tan: 'tan' }, 'the graph under it', ({ parts }, name) => { parts(part => part.viewProperties?.graphProperty)[0].viewProperties.graphProperty.value = name }),
        labels: onOff('x, y and the 1 of the circle are written in', ({ tick }, on) => tick('Labels', on)),
      },
      tells: {
        cosine: measured(-1, 1, 'the cosine', ({ model }) => model.cos(), { near: 0.02 }),
        sine: measured(-1, 1, 'the sine', ({ model }) => model.sin(), { near: 0.02 }),
        tangent: measured(-20, 20, 'the tangent', ({ model }) => (Math.abs(model.cos()) < 0.001 ? null : model.tan()), { near: 0.03 }),
      },
    },
  },
}
