import type { Icon } from './pixelize'

/** A circle, and a dot of a given size when it is filled. */
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`
/** The two axes of a graph, one pixel wide. */
const AXES = 'M2.5 1.5V21.5H22.5'

/** Icons whose parts each have their own colour and movement, most of them ours: what school and coding are drawn with. */
export const DRAWN = {
  'crossing-lines': [
    { d: AXES, wide: 1 },
    { d: 'M6 5L21 17', ink: 'white', move: { draw: true, when: [0, 0.4] } },
    { d: 'M6 18L21 4', ink: 'gold', move: { draw: true, when: [0.15, 0.55] } },
    { d: ring(13, 11, 2), ink: null, fill: 'red', move: { grow: 1.7, round: [13, 11], when: [0.55, 1] } },
  ],
  parabola: [
    { d: AXES, wide: 1 },
    { d: 'M6 3C8 21 17 21 20 3', ink: 'gold' },
    { d: ring(6.4, 5, 1.3), fill: 'white', move: { slide: [6.6, 11.3] } },
  ],
  triangles: [
    { d: 'M2 20H13V4Z', fill: 'gold', ink: 'gold' },
    { d: 'M16 20H22V11Z', fill: 'white', ink: 'white', move: { grow: 1.3, round: [22, 20] } },
  ],
  percent: [
    { d: 'M19 4L5 20', ink: 'white' },
    { d: ring(6.5, 6.5, 3), ink: 'gold', move: { slide: [0, -2], when: [0, 0.55] } },
    { d: ring(17.5, 17.5, 3), ink: 'gold', move: { slide: [0, 2], when: [0.35, 0.9] } },
  ],
  loop: [
    { d: 'M3 11v-1a4 4 0 0 1 4-4h14', ink: 'white', move: { slide: [2, 0] } },
    { d: 'M17 2l4 4-4 4', ink: 'white', move: { slide: [2, 0] } },
    { d: 'M21 13v1a4 4 0 0 1-4 4H3', ink: 'gold', move: { slide: [-2, 0] } },
    { d: 'M7 22l-4-4 4-4', ink: 'gold', move: { slide: [-2, 0] } },
  ],
  padlock: [
    { d: 'M7 11V7a5 5 0 0 1 10 0v4', ink: 'white', move: { slide: [0, -2.5] } },
    { d: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', ink: 'gold', fill: 'gold' },
    { d: 'M12 15v3', ink: 'dark' },
  ],
  flask: [
    { d: 'M8 14.5h8L19.5 21H4.5Z', ink: null, fill: 'green' },
    { d: 'M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2', ink: 'white' },
    { d: 'M8.5 2h7', ink: 'white' },
    { d: 'M10 18h.01', ink: 'white', wide: 1.6, move: { slide: [0, -4], when: [0, 0.6] } },
    { d: 'M14 19h.01', ink: 'white', wide: 1.6, move: { slide: [0, -4], when: [0.35, 1] } },
  ],
  lens: [
    { d: 'M1 7H12L22 12', ink: 'gold', wide: 1.5, move: { draw: true, when: [0, 0.6] } },
    { d: 'M1 17H12L22 12', ink: 'gold', wide: 1.5, move: { draw: true, when: [0, 0.6] } },
    { d: 'M12 2C16.5 8 16.5 16 12 22C7.5 16 7.5 8 12 2Z', ink: 'white', fill: 'blue' },
  ],
  masks: [
    { d: 'M22 5c0 9-4 12-6 12s-6-3-6-12c0-2 2-3 6-3s6 1 6 3', fill: 'gold', ink: 'gold', move: { turn: 5, round: [16, 10] } },
    { d: 'M14 6.5h.01M18 6.5h.01M18 11c-.8.8-2.4.8-3.2 0', ink: 'dark', wide: 1.6, move: { turn: 5, round: [16, 10] } },
    { d: 'M10.1 7.1C9 7.2 7.7 7.7 6 8.6c-3.5 2-4.7 3.9-3.7 5.6 4.5 7.8 9.5 8.4 11.2 7.4 1.5-1 3-4 .5-9.5z', fill: 'white', ink: 'white', move: { turn: -5, round: [8, 15] } },
    { d: 'M6.5 13.5h.01M10.5 11.5h.01M8.8 17.5c.3-1.4 2-2 3-1.5', ink: 'dark', wide: 1.6, move: { turn: -5, round: [8, 15] } },
  ],
  pencil: [
    { d: 'M2 22.5h20', ink: 'gold', wide: 1, move: { draw: true } },
    { d: 'M5 19l1.5-6L16.5 3a2.1 2.1 0 0 1 4.5 4.5L11 17.5Z', fill: 'gold', ink: 'white', move: { slide: [2, 0] } },
    { d: 'M14 6l4 4', ink: 'red', move: { slide: [2, 0] } },
  ],
  'logic-gate': [
    { d: 'M1 8h6M1 16h6', ink: 'gold' },
    { d: 'M17 12h6', ink: 'gold', move: { blink: true } },
    { d: 'M7 4h4a8 8 0 0 1 0 16h-4z', ink: 'white', fill: 'blue' },
  ],
  thermometer: [
    { d: 'M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z', ink: 'white', fill: 'white' },
    { d: 'M12 18V12', ink: 'red', wide: 2 },
    { d: 'M12 13V6', ink: 'red', wide: 2, move: { draw: true } },
    { d: ring(12, 18, 2.5), ink: null, fill: 'red' },
    { d: 'M18 5h3M18 9h2M18 13h3', ink: 'gold', wide: 1.5 },
  ],
  'rising-line': [
    { d: AXES, wide: 1 },
    { d: 'M6 18L21 5', ink: 'gold', move: { draw: true } },
    { d: 'M9.5 15.500H16.500V9.5', ink: 'white', wide: 1 },
  ],
  'x-squared': [
    { d: 'M3 9L13 21M13 9L3 21', ink: 'white' },
    { d: 'M16 4.500a2.5 2.5 0 0 1 5 0C21 7 16 8 16 11H21.5', ink: 'gold', move: { slide: [0, -1.5] } },
  ],
  'square-root': [
    { d: 'M2 13H5L9 20L13 4H22', ink: 'gold', move: { draw: true } },
    { d: 'M14.5 11L20.5 19M20.5 11L14.5 19', ink: 'white' },
  ],
  pi: [
    { d: 'M3 8C4 5 5 5 7 5H21', ink: 'gold' },
    { d: 'M9 6C9 12 8 17 5 20M15.5 6V16C15.5 20 18 20.5 20.5 18', ink: 'white', move: { slide: [0, 1.5] } },
  ],
  fraction: [
    { d: 'M3 12H21', ink: 'gold' },
    { d: 'M10 4L12.5 2.500V8.5', ink: 'white', move: { slide: [0, -1] } },
    { d: 'M9.5 16.500a2.5 2 0 0 1 5 0C14.5 19 9.5 19 9.5 21.500H15', ink: 'white', move: { slide: [0, 1] } },
  ],
  'right-triangle': [
    { d: 'M4 20H21L4 3Z', fill: 'blue', ink: 'white' },
    { d: 'M5 15.500H8.500V19', ink: 'gold', wide: 1.5, move: { blink: true } },
  ],
  'acute-angle': [
    { d: 'M12 19C12 15.5 11 13.5 9.5 11.5', ink: 'white', wide: 1.5 },
    { d: 'M3 20H21', ink: 'gold' },
    { d: 'M3 20L15 4', ink: 'gold', move: { turn: 14, round: [3, 20] } },
  ],
  'sine-wave': [
    { d: 'M1.5 12.500H22.5', wide: 1 },
    { d: 'M2 12C4.5 2 8.5 2 12 12C15.5 22 19.5 22 22 12', ink: 'gold', move: { draw: true } },
  ],
  'circle-radius': [
    { d: ring(12, 12, 9), ink: 'white', fill: 'blue' },
    { d: 'M12 12L18 6', ink: 'gold', move: { turn: 360, round: [12, 12] } },
    { d: ring(12, 12, 1.5), ink: null, fill: 'white' },
  ],
  midpoint: [
    { d: 'M4 19L20 5', ink: 'white' },
    { d: ring(4, 19, 1.5), fill: 'white' },
    { d: ring(20, 5, 1.5), fill: 'white' },
    { d: ring(12, 12, 2), ink: 'gold', fill: 'gold', move: { slide: [0, -3] } },
  ],
  coordinates: [
    { d: 'M12 2V22M2 12H22', wide: 1.5 },
    { d: ring(17, 7, 2), ink: 'gold', fill: 'gold', move: { slide: [0, 3] } },
    { d: ring(7, 17, 1.5), ink: 'red', fill: 'red', move: { slide: [0, -3] } },
  ],
  'bell-curve': [
    { d: 'M2 20C8 20 8 4 12 4C16 4 16 20 22 20Z', ink: null, fill: 'blue' },
    { d: 'M2 20C8 20 8 4 12 4C16 4 16 20 22 20', ink: 'white', move: { draw: true } },
    { d: 'M2 21.500H22', ink: 'gold', wide: 1 },
  ],
  'scatter-plot': [
    { d: AXES, wide: 1 },
    { d: 'M7 17h.01M12 15h.01M18 8h.01', ink: 'gold', wide: 3 },
    { d: 'M9 11h.01M14 9h.01M19 4h.01', ink: 'red', wide: 3, move: { slide: [0, 1.5] } },
  ],
  'plus-minus': [
    { d: 'M7 3V13M2 8H12', ink: 'gold', move: { slide: [0, -1] } },
    { d: 'M13 17H22', ink: 'white', move: { slide: [0, 1] } },
  ],
  'number-line': [
    { d: 'M1 17H23', ink: 'white' },
    { d: 'M5 14V20M12 14V20M19 14V20', ink: 'white', wide: 1.5 },
    { d: 'M5 9C7 3 10 3 12 9', ink: 'gold', wide: 1.5, move: { draw: true } },
    { d: 'M12 9C14 3 17 3 19 9', ink: 'gold', wide: 1.5, move: { draw: true, when: [0.3, 1] } },
  ],
  equals: [
    { d: 'M4 9H20', ink: 'gold', wide: 3, move: { slide: [0, -1.5] } },
    { d: 'M4 15.500H20', ink: 'white', wide: 3, move: { slide: [0, 1.5] } },
  ],
  'letter-x': [
    { d: 'M5 5C9 4 10 7 12 12C14 17 15 20 19 19', ink: 'gold', wide: 3 },
    { d: 'M19 5C15 4 14 7 12 12C10 17 9 20 5 19', ink: 'white', move: { draw: true } },
  ],
  staircase: [
    { d: 'M2 21V17H8V12H14V7H20V21Z', fill: 'gold', ink: 'gold' },
    { d: 'M3 12h.01', ink: 'white', wide: 3, move: { slide: [0, -3] } },
  ],
  'overlapping-circles': [
    { d: ring(8.5, 12, 6.5), ink: 'gold', move: { slide: [1.5, 0] } },
    { d: ring(15.5, 12, 6.5), ink: 'white', move: { slide: [-1.5, 0] } },
  ],
  matrix: [
    { d: 'M7 3H3V21H7M17 3H21V21H17', ink: 'white' },
    { d: 'M9 8h.01M15 16h.01', ink: 'gold', wide: 3.5, move: { blink: true } },
    { d: 'M15 8h.01M9 16h.01', ink: 'white', wide: 3.5 },
  ],
  integral: [
    { d: 'M19 5C18 1 13 1 12.5 6L11.5 18C11 23 6 23 5 19', ink: 'gold', move: { draw: true } },
  ],
  'tangent-line': [
    { d: AXES, wide: 1 },
    { d: 'M6 19C13 19 17 14 19 4', ink: 'white' },
    { d: 'M8 20L21 7', ink: 'gold', wide: 1.5, move: { turn: 8, round: [15, 13] } },
    { d: ring(15, 14, 1), ink: 'red', fill: 'red' },
  ],
  'growing-curve': [
    { d: AXES, wide: 1 },
    { d: 'M5 18C15 18 18 13 20 3', ink: 'gold', move: { draw: true } },
  ],
  'greater-than': [{ d: 'M6 4L18 12L6 20', ink: 'gold', wide: 3, move: { slide: [2, 0] } }],
  'vector-arrow': [
    { d: 'M4 20L19 5M10 5H19V14', ink: 'gold', move: { slide: [1.5, -1.5] } },
    { d: ring(4, 20, 1), fill: 'white' },
  ],
  parallelogram: [
    { d: 'M7 5H22L17 19H2Z', fill: 'gold', ink: 'white' },
    { d: 'M7.5 6V18', ink: 'dark', wide: 1, move: { blink: true } },
  ],
  cylinder: [
    { d: 'M4 6V18C4 23 20 23 20 18V6Z', fill: 'blue', ink: 'white' },
    { d: 'M4 6C4 1 20 1 20 6C20 11 4 11 4 6Z', fill: 'white', ink: 'white', move: { slide: [0, -1.5] } },
  ],
  mirror: [
    { d: 'M2 19.500H22', ink: 'blue', wide: 3 },
    { d: 'M3 4L12 17', ink: 'gold', move: { draw: true, when: [0, 0.5] } },
    { d: 'M12 17L21 4M16 4.500H21V9.5', ink: 'gold', move: { draw: true, when: [0.3, 0.9] } },
  ],
  prism: [
    { d: 'M1 14L9 11', ink: 'white' },
    { d: 'M15 11L23 8', ink: 'red', wide: 1.5, move: { slide: [1, 0] } },
    { d: 'M15 12L23 12', ink: 'gold', wide: 1.5, move: { slide: [1, 0] } },
    { d: 'M15 14L23 16', ink: 'green', wide: 1.5, move: { slide: [1, 0] } },
    { d: 'M12 4L20 20H4Z', fill: 'blue', ink: 'white' },
  ],
  pendulum: [
    { d: 'M3 3H21', ink: 'white' },
    { d: 'M12 3V16', ink: 'white', wide: 1.5, move: { turn: 20, round: [12, 3] } },
    { d: ring(12, 18, 3), ink: 'gold', fill: 'gold', move: { turn: 20, round: [12, 3] } },
  ],
  spring: [
    { d: 'M5 3H19M12 3V5L17 7L7 10L17 13L7 16L12 17', ink: 'white', wide: 1.5 },
    { d: 'M8 18H16V23H8Z', ink: 'gold', fill: 'gold', move: { slide: [0, 1.5] } },
  ],
  circuit: [
    { d: 'M8 20H3V5H21V20H16', ink: 'gold', wide: 1.5 },
    { d: 'M10 16V23M14 18V22', ink: 'white', move: { blink: true } },
    { d: ring(12, 5, 3), fill: 'gold', ink: 'white' },
  ],
  molecule: [
    { d: 'M12 11L5 18M12 11L19 18M12 11V4', ink: 'white' },
    { d: ring(12, 11, 3.5), fill: 'red', ink: 'red' },
    { d: ring(5, 18, 2), fill: 'white', move: { slide: [-1, 1] } },
    { d: ring(19, 18, 2), fill: 'white', move: { slide: [1, 1] } },
    { d: ring(12, 4, 1.5), fill: 'gold', ink: 'gold', move: { slide: [0, -1] } },
  ],
  'element-tile': [
    { d: 'M3 3H21V21H3Z', fill: 'blue', ink: 'white' },
    { d: 'M8 8V17M14 8V17M8 12.500H14', ink: 'gold' },
    { d: 'M17.5 7h.01', ink: 'white', wide: 1.5, move: { blink: true } },
  ],
  cell: [
    { d: ring(12, 12, 10), fill: 'green', ink: 'white' },
    { d: ring(13, 12, 3), fill: 'red', ink: 'red', move: { slide: [-2, 1] } },
    { d: 'M7 8h.01M8 17h.01M17 17h.01M14 6h.01', ink: 'white', wide: 1.8 },
  ],
  planets: [
    { d: ring(12, 12, 4), fill: 'gold', ink: 'gold' },
    { d: ring(12, 12, 9.5), ink: 'white', wide: 1 },
    { d: ring(19, 5.5, 1.5), fill: 'blue', ink: 'blue', move: { turn: 360, round: [12, 12] } },
  ],
  plant: [
    { d: 'M12 15V8', ink: 'green' },
    { d: 'M12 10C5 11 3 7 3 3C9 3 12 5 12 10Z', fill: 'green', ink: 'green', move: { turn: 6, round: [12, 10] } },
    { d: 'M12 12C12 7 15 5 21 5C21 10 18 12 12 12Z', fill: 'green', ink: 'green', move: { turn: -6, round: [12, 12] } },
    { d: 'M5 15H19L17 22H7Z', fill: 'brown', ink: 'brown' },
  ],
  binary: [
    { d: 'M4 4a2.5 3 0 0 1 5 0V7a2.5 3 0 0 1 -5 0ZM15 14a2.5 3 0 0 1 5 0V18a2.5 3 0 0 1 -5 0Z', ink: 'gold', move: { slide: [0, -1.5] } },
    { d: 'M15 3.500L17.5 2V10M4 13.500L6.5 12V21', ink: 'white', move: { slide: [0, 1.5] } },
  ],
  'if-else': [
    { d: 'M12 2V7M12 7L5 14V21M12 7L19 14V21', ink: 'white' },
    { d: ring(12, 7, 2.5), fill: 'gold', ink: 'gold' },
    { d: 'M2 18L5 21L8 18', ink: 'green', move: { slide: [0, 1.5], when: [0, 0.5] } },
    { d: 'M16 18L19 21L22 18', ink: 'red', move: { slide: [0, 1.5], when: [0.5, 1] } },
  ],
  function: [
    { d: 'M10 3C7 2 6 4 6 6V18C6 21 5 22 2 21M2 10H10', ink: 'gold' },
    { d: 'M13 12L20 20M20 12L13 20', ink: 'white', move: { slide: [0, -1.5] } },
  ],
  'web-tag': [
    { d: 'M7 6L2 12L7 18', ink: 'white', move: { slide: [-1.5, 0] } },
    { d: 'M17 6L22 12L17 18', ink: 'white', move: { slide: [1.5, 0] } },
    { d: 'M14 3L10 21', ink: 'gold' },
  ],
  'binary-tree': [
    { d: 'M12 5L5 12M12 5L19 12M5 12L2.5 20M5 12L9 20', ink: 'white', wide: 1.5 },
    { d: ring(12, 5, 2.5), fill: 'gold', ink: 'gold', move: { grow: 1.2, round: [12, 5], when: [0, 0.4] } },
    { d: ring(5, 12.5, 2), fill: 'gold', ink: 'gold', move: { grow: 1.3, round: [5, 12.5], when: [0.3, 0.7] } },
    { d: ring(19, 12.5, 2), fill: 'white' },
    { d: 'M3 20h.01M9 20h.01', ink: 'white', wide: 3.5 },
  ],
  'sorting-bars': [
    { d: 'M4 21V15', ink: 'white', wide: 3.5 },
    { d: 'M9.5 21V5', ink: 'gold', wide: 3.5, move: { slide: [5, 0] } },
    { d: 'M15 21V11', ink: 'white', wide: 3.5, move: { slide: [-5, 0] } },
    { d: 'M20.5 21V2', ink: 'white', wide: 3.5 },
  ],
  'neural-network': [
    { d: 'M4 6L12 4M4 6L12 12M4 6L12 20M4 18L12 4M4 18L12 12M4 18L12 20M12 4L20 12M12 12L20 12M12 20L20 12', ink: 'white', wide: 1 },
    { d: 'M4 6h.01M4 18h.01', ink: 'blue', wide: 4, move: { grow: 1.15, round: [4, 12], when: [0, 0.4] } },
    { d: 'M12 4h.01M12 12h.01M12 20h.01', ink: 'gold', wide: 4, move: { grow: 1.12, round: [12, 12], when: [0.3, 0.7] } },
    { d: 'M20 12h.01', ink: 'red', wide: 4.5, move: { slide: [1, 0], when: [0.6, 1] } },
  ],
  pyramid: [
    { d: 'M12 3L23 20H1Z', fill: 'gold', ink: 'gold' },
    { d: 'M12 3L16 20', ink: 'brown', wide: 1.5 },
    { d: 'M19 4h.01', ink: 'white', wide: 3, move: { slide: [0, -1.5] } },
  ],
  flower: [
    { d: 'M12 14V23', ink: 'green' },
    { d: 'M12 4h.01M7 7h.01M17 7h.01M8.5 12.500h.01M15.5 12.500h.01', ink: 'red', wide: 6, move: { turn: 12, round: [12, 9] } },
    { d: ring(12, 9, 1.5), fill: 'gold', ink: 'gold' },
  ],
  football: [
    { d: ring(12, 12, 10), fill: 'white', ink: 'white', move: { turn: 360, round: [12, 12] } },
    { d: 'M12 8L16 11L14.5 15.500H9.500L8 11Z', fill: 'dark', ink: 'dark', move: { turn: 360, round: [12, 12] } },
    { d: 'M12 3V7M21 10L17 11M17.5 19L15 16M6.5 19L9 16M3 10L7 11', ink: 'dark', wide: 1.5, move: { turn: 360, round: [12, 12] } },
  ],
  dice: [
    { d: 'M4 8H16V20H4Z', fill: 'white', move: { turn: 8, round: [10, 14] } },
    { d: 'M7 11h.01M10 14h.01M13 17h.01', ink: 'dark', wide: 2, move: { turn: 8, round: [10, 14] } },
    { d: 'M15 2L22 5L20 12L17 11V7H13Z', fill: 'red', ink: 'red', move: { slide: [1, -1] } },
    { d: 'M18 6.5h.01', wide: 2, move: { slide: [1, -1] } },
  ],
  atom: [
    { d: 'M7 3.3A10 3.6 60 0 1 17 20.7A10 3.6 60 0 1 7 3.3M17 3.3A10 3.6 120 0 1 7 20.7A10 3.6 120 0 1 17 3.3', wide: 1.3 },
    { d: ring(12, 12, 2), ink: 'red', fill: 'red', move: { grow: 1.3, round: [12, 12] } },
    { d: 'M17 4h.01M7 20h.01', ink: 'gold', wide: 3, move: { turn: 10, round: [12, 12] } },
  ],
  dna: [
    { d: 'M8 5H16M8 12H16M8 19H16', ink: 'red', wide: 1.5, move: { blink: true } },
    { d: 'M6 2C6 8 18 7 18 12C18 17 6 16 6 22', ink: 'gold' },
    { d: 'M18 2C18 8 6 7 6 12C6 17 18 16 18 22', ink: 'white' },
  ],
  gear: [
    { d: 'M12 2V22M2 12H22M5 5L19 19M19 5L5 19', wide: 4, move: { turn: 45, round: [12, 12] } },
    { d: ring(12, 12, 6), fill: 'white', ink: 'white' },
    { d: ring(12, 12, 2), fill: 'gold', ink: 'gold' },
  ],
  dumbbell: [
    { d: 'M5 12H19', ink: 'gold', move: { slide: [0, -2] } },
    { d: 'M5 6V18M19 6V18', wide: 4, move: { slide: [0, -2] } },
    { d: 'M1.5 9V15M22.5 9V15', wide: 2, move: { slide: [0, -2] } },
  ],
  castle: [
    { d: 'M3 22V4H6V7H9V4H12V7H15V4H18V7H21V22Z', fill: 'white', ink: 'white' },
    { d: 'M9 22V17C9 13 15 13 15 17V22Z', fill: 'brown', ink: 'brown' },
    { d: 'M12 1V3', ink: 'red', wide: 3, move: { slide: [1.5, 0] } },
  ],
  palette: [
    { d: 'M12 2C5 2 1 7 1 12C1 18 6 22 11 22C15 22 12 17 15 16C18 15 23 17 23 11C23 6 18 2 12 2Z', fill: 'brown', ink: 'white' },
    { d: 'M7 8h.01', ink: 'red', wide: 4, move: { slide: [0, -1] } },
    { d: 'M14 6h.01', ink: 'gold', wide: 4, move: { slide: [0, -1] } },
    { d: 'M6 14h.01', ink: 'green', wide: 4, move: { slide: [0, -1] } },
    { d: 'M19 10h.01', ink: 'blue', wide: 4, move: { slide: [0, -1] } },
  ],
  egg: [
    { d: 'M3 8C3 3 9 1 13 4C16 6 22 7 22 13C22 19 16 22 11 21C7 20 7 18 5 16C2 14 2 11 3 8Z', fill: 'white' },
    { d: ring(12, 12, 4), fill: 'gold', ink: 'gold', move: { slide: [0, -1] } },
  ],
  dog: [
    { d: 'M5 6H19V16C19 23 5 23 5 16Z', fill: 'gold', ink: 'gold' },
    { d: 'M5 5L2 9V15L6 13ZM19 5L22 9V15L18 13Z', fill: 'brown', ink: 'brown', move: { slide: [0, 1.5] } },
    { d: 'M9 11h.01M15 11h.01M12 15H12.5', ink: 'dark', wide: 2.5 },
    { d: 'M12 18V20', ink: 'red', wide: 2.5 },
  ],
  brain: [
    { d: 'M12 4C9 1 4 3 4 7C0 9 1 15 4 16C4 21 9 23 12 20C15 23 20 21 20 16C23 15 24 9 20 7C20 3 15 1 12 4Z', fill: 'red', ink: 'red', move: { grow: 1.07, round: [12, 12] } },
    { d: 'M12 4V20M8 7C8 10 5 10 4 11M8 17C8 14 6 14 5 14M16 7C16 10 19 10 20 11M16 17C16 14 18 14 19 14', ink: 'white', wide: 1 },
  ],
  volcano: [
    { d: 'M9 9L2 21H22L15 9Z', fill: 'brown', ink: 'brown' },
    { d: 'M9 9L8 14L11 12L13 16L15 12L16 14L15 9Z', fill: 'red', ink: 'red' },
    { d: 'M12 5h.01M8 3h.01M16 2.5h.01', ink: 'gold', wide: 2.5, move: { slide: [0, -1.5] } },
  ],
  chess: [
    { d: 'M12 8L17 20H7Z', fill: 'white' },
    { d: ring(12, 6, 3.5), fill: 'white', move: { slide: [0, -1] } },
    { d: 'M5 21H19', ink: 'gold', wide: 3 },
  ],
  snake: [
    { d: 'M19 5H9C4 5 4 12 9 12H15C20 12 20 20 15 20H3', ink: 'green', wide: 4 },
    { d: 'M21 5.5H24', ink: 'red', wide: 1.3, move: { blink: true } },
    { d: 'M18.5 4.5h.01', ink: 'dark', wide: 1.5 },
  ],
  'question-mark': [
    { d: 'M7 8C7 1.5 17 1.5 17 8C17 12 12 12 12 15.5', ink: 'gold', wide: 3, move: { slide: [0, -1] } },
    { d: 'M12 21h.01', ink: 'white', wide: 4 },
  ],
} satisfies Record<string, Icon>
