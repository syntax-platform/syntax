import { count, onOff, type Simulation } from '../define.js'

const number = (letter: string, from: number, to: number, says = `the number ${letter}`) => count(from, to, says, ({ model }, value) => { model[`${letter}Property`].value = value })
const shown = (label: string, says: string) => onOff(says, ({ tick }, on) => tick(label, on))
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
    },
    'standard-form': {
      n: 2, title: 'Standard Form',
      opens: 'y = x^2 with a, b and c as whole numbers to change. Tick Vertex, Axis of Symmetry or Roots',
      set: {
        ...abc,
        vertex: shown('Vertex', 'its vertex is marked'),
        axis: shown('Axis of Symmetry', 'its axis of symmetry is drawn'),
        roots: shown('Roots', 'its roots are marked'),
      },
    },
    'vertex-form': {
      n: 3, title: 'Vertex Form',
      opens: 'y = (x - 0)^2 + 0 with its vertex marked. Drag the vertex or change a, h and k',
      set: {
        a: number('a', -6, 6),
        h: number('h', -9, 9, 'x of the vertex'),
        k: number('k', -9, 9, 'y of the vertex'),
      },
    },
    focus: {
      n: 4, title: 'Focus & Directrix',
      opens: 'a parabola with its vertex, focus at (0, 2) and directrix. Slide p, h and k',
      set: {
        p: number('p', -9, 9, 'how far the focus is from the vertex, not 0'),
        h: number('h', -6, 6, 'x of the vertex'),
        k: number('k', -6, 6, 'y of the vertex'),
      },
    },
  },
}
