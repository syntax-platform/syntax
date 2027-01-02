// What the owner had to say again and again about lesson types, as far as a file can show it. The skill lesson-types says why.
// A list of what still breaks a rule only ever gets shorter: mend one and its line must go.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'
import { OFFERED } from '@syntax-platform/course'
import { DEFAULT_SITE_PREFS } from '../settings/settingsModel'

const LESSON = path.resolve(__dirname, '../lesson')
const files = readdirSync(LESSON, { recursive: true, encoding: 'utf8' }).map(file => file.replaceAll('\\', '/')).filter(file => !/\.test\.tsx?$/.test(file)).sort()
const read = (file: string) => readFileSync(path.join(LESSON, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const code = files.filter(file => /\.tsx?$/.test(file))
/** What draws something. */
const drawn = files.filter(file => file.endsWith('.tsx'))
const styles = files.filter(file => file.endsWith('.css'))
const having = (list: string[], what: RegExp) => list.filter(file => what.test(read(file)))

it('has one handle, and nothing else that is dragged without a reason', () => {
  // parts/core/Handle.tsx with useHold.ts. On 1 January 2027 there were three handles, and the owner saw "weird blue squares".
  expect(having([...drawn, ...styles], /type="range"|slider-thumb|range-thumb/), 'use parts/core/Slider.tsx').toEqual(['parts/core/Slider.tsx'])
  expect(having(code, /\buseDrag\(/), 'draw Handle and take hold of it with useHold').toEqual([
    'parts/core/drag.ts',
    'parts/core/useHold.ts',
    'parts/core/useTiles.tsx', // a whole tile is carried
    'parts/match-pairs/MatchPairs.tsx', // ended
    'parts/plot/PlotPage.tsx', // draws Handle, and moves points and lines together
    'parts/put-in-order/PutInOrder.tsx', // a whole row is carried
  ])
  expect(having(code, /pointermove|onPointerMove/).filter(file => file.startsWith('parts/')), 'follow the finger with parts/core/drag.ts').toEqual([
    'parts/code/workspace/Divider.tsx', // the line between two windows
    'parts/core/drag.ts',
    'parts/drawing/Blocks.tsx', // ended, with take-hold
    'parts/maths/MathsPad.tsx', // a key that is held
    'parts/problem/keys.ts',
  ])
})

it('puts what a program prints under it, but where the learner types the code', () => {
  // "it used to just show it below and it made so much more sense". Everywhere else the program and its output are parts/code/Console.tsx.
  expect(having(drawn, /from '(\.|\.\.|\.\.\/code|\.\.\/code\/workspace)\/(Output|Results)'/)).toEqual(['parts/code/WriteCode.tsx', 'parts/code/workspace/Results.tsx', 'parts/code/workspace/Workspace.tsx'])
})

it('starts with the question on the left', () => {
  expect(DEFAULT_SITE_PREFS.questionSide).toBe('left')
})

it('puts a new lesson type in the folder of its subject', () => {
  // src/site/lesson/types/<core, maths, science or coding>/<type>. These are from before that, and move there one by one.
  // What every lesson type shares may still be added here, by name.
  const before = ['build-from-tiles', 'change-and-see', 'choose-graph', 'choose-many', 'code', 'core', 'drawing', 'figures', 'fill-gaps', 'gates', 'help', 'keypad', 'match-pairs', 'maths', 'paper', 'passage', 'plot', 'problem', 'put-in-order', 'questions', 'recap', 'rover', 'simulation', 'solution', 'solve-clues', 'stage3d']
  expect(readdirSync(path.join(LESSON, 'parts')).filter(name => !before.includes(name))).toEqual([])
  const types = path.join(LESSON, 'types')
  expect(existsSync(types) ? readdirSync(types).filter(name => !['core', 'maths', 'science', 'coding'].includes(name)) : []).toEqual([])
})

it('moves only what a browser moves for free', () => {
  const layout = /(?:^|[\s,;{])(width|height|top|left|right|bottom|inset|margin|padding|font-size|max-height|grid-template-\w+|gap)[\w-]*(?=\s*:|\s+[\d.]+m?s)/
  const moving = styles.flatMap(file => {
    const css = read(file)
    const frames = [...css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)/g)].filter(([, , inside]) => layout.test(inside!)).map(([, name]) => `${file}: ${name}`)
    const glides = [...css.matchAll(/transition(?:-property)?\s*:\s*([^;}]+)/g)].filter(([, what]) => layout.test(what!)).map(([, what]) => `${file}: ${layout.exec(what!)![1]}`)
    return [...frames, ...glides]
  })
  expect([...new Set(moving)]).toEqual(['parts/code/workspace/workspace.css: grid-template-rows'])
})

it('writes nothing smaller than 14 pixels', () => {
  // "why is the text so small on this page". The numbers of a graph are small on purpose (N229).
  const small = styles.filter(file => file !== 'parts/plot/plot.css')
    .filter(file => [...read(file).matchAll(/font(?:-size)?\s*:\s*(?:\d{3}\s+)?(?:(?:clamp|max)\()?(\d+(?:\.\d+)?)px/g)].some(([, size]) => Number(size) < 14))
  expect(small).toEqual([
    'parts/code/code.css',
    'parts/code/console.css',
    'parts/code/workspace/workspace.css',
    'parts/core/answer-tile.css',
    'parts/core/base.css',
    'parts/fill-gaps/fill-gaps.css',
    'parts/problem/full/full.css',
    'parts/rover/program.css',
    'parts/simulation/simulation.css',
    'screen/lesson.css',
  ])
})

it('shows every offered lesson type in Dev, where it is judged', () => {
  const shown = readFileSync(path.resolve(__dirname, '../pages/DevPartsPage.tsx'), 'utf8')
  const missing = OFFERED.filter(kind => !shown.includes(`page('${kind}')`) && !shown.includes(`kind: '${kind}'`))
  expect(missing).toEqual([])
})

it('has skills that are short and name only files that are there', () => {
  const root = path.resolve(__dirname, '../../..')
  for (const skill of ['lesson-types', 'find-a-library', 'plan-lesson-type', 'build-lesson-type', 'lay-out-lesson', 'judge-lesson-type', 'remove-lesson-type']) {
    const text = readFileSync(path.join(root, '.claude/skills', skill, 'SKILL.md'), 'utf8')
    expect(text.split(/\s+/).length, `${skill} is read whole, so it stays under 900 words`).toBeLessThan(900)
    const named = [...text.matchAll(/`([\w@./-]+)`/g)].map(([, name]) => name!)
      .filter(name => /^(src|packages|scripts|plan|courses)\//.test(name) || /^(parts|screen|wins)\//.test(name) && skill === 'build-lesson-type')
    const gone = named.filter(name => ![root, LESSON, path.join(root, 'packages/course/src')].some(from => existsSync(path.join(from, name))))
    expect(gone, skill).toEqual([])
  }
})
