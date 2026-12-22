import type { ComponentType } from 'react'
import { Balance } from './Balance'
import { Colour } from './Colour'
import { Field } from './Field'
import { Fraction } from './Fraction'
import { Logic } from './Logic'
import { Orbit } from './Orbit'
import { Prism } from './Prism'
import { Sorting } from './Sorting'
import { Tabletop } from './Tabletop'
import { Tones } from './Tones'
import { Tracer } from './Tracer'
import { Wave } from './Wave'
import './studies.css'

/** A component being tried out. `page` is how an AI would write it if it joins the lessons. */
export interface Study { id: string; name: string; purpose: string; View: ComponentType; page: { id: string; kind: string; input: Record<string, unknown> } }

const study = (id: string, name: string, purpose: string, View: ComponentType, input: Record<string, unknown>): Study =>
  ({ id, name, purpose, View, page: { id: `try-${id}`, kind: id, input } })

export const STUDIES: Study[] = [
  study('orbit-launch', 'Orbit', 'Send a probe past a star and through a ring.', Orbit, { prompt: 'Send the probe through the ring.', pull: 'standard', launch: { x: 84, y: 340 }, ring: { x: 492, y: 128 }, hint: 'Aim beside the star, not at it.' }),
  study('light-prism', 'Prism', 'Pull white light apart by moving a piece of glass.', Prism, { prompt: 'Split the beam into its colours.', glass: 'glass', turn: 0, goal: 'split' }),
  study('wave-match', 'Wave', 'Shape a wave until it matches another.', Wave, { prompt: 'Match the dotted wave.', target: [0.72, -0.18, -0.68], start: [0.42, 0, -0.3], close: 0.94 }),
  study('logic-circuit', 'Logic Circuit', 'Flip switches and change gates to light a lamp.', Logic, { prompt: 'Light the lamp.', switches: ['A', 'B', 'C'], gates: [{ id: 'g1', rule: 'AND', in: ['A', 'B'] }, { id: 'g2', rule: 'XOR', in: ['g1', 'C'] }], goal: { g2: true } }),
  study('balance-scale', 'Balance', 'Solve an equation by keeping a scale level.', Balance, { prompt: 'Find what x weighs.', left: '2x + 1', right: '7', answer: 3 }),
  study('vector-field', 'Field', 'Move a charge and watch the field around it turn.', Field, { prompt: 'Which way does the field point?', charges: [{ sign: '-', x: 300, y: 225 }], needles: [10, 8] }),
  study('fraction-wheel', 'Fraction Wheel', 'Fill part of a circle to make a fraction.', Fraction, { prompt: 'Fill 5/8 of the circle.', parts: [4, 8, 16], answer: '5/8' }),
  study('tone-mixer', 'Tone Mixer', 'Build a sound out of plain tones.', Tones, { prompt: 'Make the wave square.', tones: [1, 0, 0.33, 0, 0.2], goal: 'square' }),
  study('code-tracer', 'Code Tracer', 'Run a program one line at a time and see what it holds.', Tracer, { prompt: 'What is y at the end?', code: ['let x = 2', 'let y = 3', 'x = x + y', 'y = x * 2'], watch: ['x', 'y'], answer: 10 }),
  study('sort-race', 'Sorting Race', 'Two ways of sorting, side by side.', Sorting, { prompt: 'Which one needs fewer swaps?', row: [9, 4, 14, 1, 11, 6, 16, 3], racers: ['quick', 'insertion'], answer: 'quick' }),
  study('colour-match', 'Colour Match', 'Mix a hue with white and black to match a swatch.', Colour, { prompt: 'Match the upper swatch.', target: '#cf4a2c', close: 0.93 }),
  study('course-table', 'Course Table', 'A whole course laid out, with an AI at work on it.', Tabletop, { course: 'Waves and Light', pages: ['gravity', 'weight', 'chord', 'beam', 'check'], draft: 4 }),
]
