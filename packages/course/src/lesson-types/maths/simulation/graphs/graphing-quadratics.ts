import { count, counted, measured, onOff, type Inside, type Simulation } from '../../../core/simulation/define.js'

const number = (letter: string, from: number, to: number, says = `the number ${letter}`) => count(from, to, says, ({ model }, value) => { model[`${letter}Property`].value = value }, { look: ({ model }) => model[`${letter}Property`].value })
const shown = (label: string, says: string) => onOff(says, ({ tick }, on) => tick(label, on))
const curve = ({ model }: Inside) => model.quadraticProperty.value
/** From left to right. A curve that is only a line has no roots here. */
const rootsOf = (inside: Inside): number[] => (curve(inside).roots ?? []).map(({ x }: { x: number }) => x).sort((a: number, b: number) => a - b)
const vertex = {
  'vertex-x': measured(-20, 20, 'the x of the vertex', inside => curve(inside).vertex?.x ?? null, { near: 0.02 }),
  'vertex-y': measured(-60, 60, 'the y of the vertex', inside => curve(inside).vertex?.y ?? null, { near: 0.02 }),
}
const roots = {
  roots: counted(0, 2, 'the number of roots', inside => rootsOf(inside).length),
  'left-root': measured(-40, 40, 'the root on the left', inside => rootsOf(inside)[0] ?? null, { near: 0.02 }),
  'right-root': measured(-40, 40, 'the root on the right', inside => rootsOf(inside).at(-1) ?? null, { near: 0.02 }),
}
const abc = { a: number('a', -6, 6), b: number('b', -6, 6), c: number('c', -6, 6) }

export const graphingQuadratics: Simulation = {
  title: 'Graphing Quadratics',
  file: { version: '1.4.1', sha256: 'd9fed50d396577c3bc4c39337cb0d25ff8d908bec1855529d3ddf4bd4f7f217e' },
  about: ['quadratic', 'parabola', 'vertex', 'completing the square'],
  shows: 'a parabola changing as each number in its equation changes',
  screens: {
    explore: {
      n: 1, title: 'Explore',
      opens: 'y = x^2 with a slider each for a, b and c',
      set: {
        ...abc,
      },
      tells: { ...vertex, ...roots },
    },
    'standard-form': {
      n: 2, title: 'Standard Form',
      opens: 'y = x^2 with a, b and c as whole numbers to change. Tick Vertex, Axis of Symmetry or Roots',
      set: {
        ...abc,
        'show-vertex': shown('Vertex', 'its vertex is marked'),
        'show-axis': shown('Axis of Symmetry', 'its axis of symmetry is drawn'),
        'show-roots': shown('Roots', 'its roots are marked'),
      },
      tells: { ...vertex, ...roots },
    },
    'vertex-form': {
      n: 3, title: 'Vertex Form',
      opens: 'y = (x - 0)^2 + 0 with its vertex marked. Drag the vertex or change a, h and k',
      set: {
        a: number('a', -6, 6),
        h: number('h', -9, 9, 'the x of the vertex'),
        k: number('k', -9, 9, 'the y of the vertex'),
      },
      tells: roots,
    },
    focus: {
      n: 4, title: 'Focus & Directrix',
      opens: 'a parabola with its vertex, focus at (0, 2) and directrix. Slide p, h and k',
      set: {
        p: number('p', -9, 9, 'the distance from the vertex to the focus (never 0)'),
        h: number('h', -6, 6, 'the x of the vertex'),
        k: number('k', -6, 6, 'the y of the vertex'),
      },
    },
  },
}
