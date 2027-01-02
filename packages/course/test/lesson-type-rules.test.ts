// What an author copies first is the example of a lesson type, so each holds to what the owner asks of every page. A list of
// what still breaks a rule only ever gets shorter: mend one and its line must go.
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { OFFERED } from '../src/index.js'
import { courseLessonTypes } from '../src/parts/index.js'

const all = courseLessonTypes()
const exampleOf = (kind: string) => { const type = all.get(kind)!; return (type.authoring?.example ?? type.example) as { prompt?: string } }

/** One program is one word, and so is a formula. */
const words = (text: string) => text.replace(/`[^`]*`|\$[^$]*\$/g, 'x').split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length

it('asks in 14 words or fewer', () => {
  // "the short question at the top instead of this long ramblings". Aim for 4 to 12. A workspace is a whole lesson, and its task is read beside the code.
  const long = OFFERED.filter(kind => kind !== 'workspace' && words(exampleOf(kind).prompt ?? '') > 14)
  expect(long.sort()).toEqual(['run-code', 'science-simulation', 'write-code'])
})

it('has no example from below high school', () => {
  // "why am I learning grade school shit?" Nobody with a first name runs, swims or shares sweets, and nothing is counted in boxes.
  const young = /\b(Ana|Anna|Ben|Sam|Tom|Mia|Leo|Maya|Lily|Noor|Otto|pencils?|apples?|cookies|candy|candies|sweets|marbles|stickers|toys?|balloons?)\b/
  expect(OFFERED.filter(kind => young.test(JSON.stringify(exampleOf(kind)))).sort()).toEqual(['keypad'])
})

it('puts a new lesson type in the folder of its subject', () => {
  // lesson-types/<core, maths, science or coding>/<type>. The files beside them are from before that, and move there one by one.
  const folder = fileURLToPath(new URL('../src/lesson-types/', import.meta.url))
  const inside = readdirSync(folder, { withFileTypes: true })
  expect(inside.filter(one => one.isDirectory() && !['core', 'maths', 'science', 'coding'].includes(one.name))).toEqual([])
  const before = ['change-and-see', 'choose-many', 'choose-points', 'circuit', 'drive-rover', 'equation', 'fill-gaps', 'formula', 'logic-gates', 'match-pairs', 'move-shape', 'passage-text', 'passage', 'plot', 'problem', 'put-in-order', 'ratios', 'read-code', 'run-code', 'simulations', 'solution-lines', 'solution-sent', 'solution', 'solve-clues', 'take-hold', 'subjects']
  expect(inside.filter(one => one.isFile() && !before.includes(one.name.replace(/\.ts$/, ''))).map(one => one.name)).toEqual([])
  const types = readFileSync(new URL('../src/lesson-types.ts', import.meta.url), 'utf8')
  expect([...types.matchAll(/^export const (\w+Type)\b/gm)].map(([, name]) => name).sort()).toEqual(['chooseOneType', 'textType'])
})
