import type { Icon } from './pixelize'

/** A circle, and a dot of a given size when it is filled. */
const ring = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`
/** The two axes of a graph, one pixel wide. */
const AXES = 'M2.5 1.5V21.5H22.5'

/** Every icon a course can have. Names say what is seen. Most lines are Lucide's (THIRD-PARTY-NOTICES.md), the rest ours. */
export const ICONS = {
  'crossing-lines': [
    { d: AXES, wide: 1 },
    { d: 'M6 5L21 17', ink: 'white', move: { draw: true, when: [0, 0.4] } },
    { d: 'M6 18L21 4', ink: 'gold', move: { draw: true, when: [0.15, 0.55] } },
    { d: ring(13.5, 11, 1.5), fill: 'red', ink: 'red', move: { grow: 1.9, round: [13.5, 11], when: [0.55, 1] } },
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
  pen: [
    { d: 'M2 22.5h20', ink: 'gold', wide: 1, move: { draw: true } },
    { d: 'M5 19l1.5-6L16.5 3a2.1 2.1 0 0 1 4.5 4.5L11 17.5Z', fill: 'gold', ink: 'white', move: { slide: [2, 0] } },
    { d: 'M14 6l4 4', ink: 'red', move: { slide: [2, 0] } },
  ],
  gate: [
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
} satisfies Record<string, Icon>

export type IconName = keyof typeof ICONS
