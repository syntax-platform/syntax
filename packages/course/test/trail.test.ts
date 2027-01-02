import { describe, expect, it } from 'vitest'
import { chainInWords, chainOf, whatChanged, type Trail, type TrailEntry } from '../src/trail.js'

const page = (kind: string, prompt: string, more: object = {}) => ({ kind, input: { prompt, ...more } })
const entry = (at: number, event: object) => ({ at, ai: 'Gemini', guidance: '1.2.0 abcd1234', ...event }) as TrailEntry
const tried = (at: number, end: string, count: number, pages: [number, object][], more: object = {}) => entry(at, { kind: 'lesson', lessonId: 'one', end, count, pages: pages.map(([at, page]) => ({ at, page })), ...more })
const trail = (entries: TrailEntry[], more: Partial<Trail> = {}): Trail => ({ courseId: 'c', name: 'Lines', asked: 'slope please', plan: null, entries, changes: [], ...more })
const course = (...pages: object[]) => ({ name: 'Lines', lessons: [{ id: 'one', name: 'Slope', pages }] }) as never

describe('the chain of a course', () => {
  const steps = [
    { teaches: 'Rise over run', uses: ['adding'], because: 'Steps come first.' },
    { do: 'Name it.', way: 'shown', teaches: 'slope', uses: ['rise  over run'], because: 'The word follows.' },
    { teaches: 'the starting value', uses: ['slope', 'the y axis', 'the end value'] },
    { teaches: 'the end value', uses: [] },
  ]

  it('says where each thing a page uses was taught, and which was taught nowhere before it', () => {
    const chain = chainOf(course(...steps.map((_, n) => page('keypad', `${n}`))), null, { knows: ['adding'], lessons: [{ steps }] })
    expect(chain.lessons[0]!.pages.map(({ uses }) => uses.map(({ from }) => from))).toEqual([['known'], [{ lesson: 1, page: 1 }], [{ lesson: 1, page: 2 }, null, null], []])
    expect(chain.lessons[0]!.pages[1]).toMatchObject({ way: 'shown', does: 'Name it.' })
    expect(chain.untaught).toBe(2)
    expect(chain.kept).toBe(false)
    expect(chainInWords(chain)).toMatch(/Uses: the y axis \(NO PAGE BEFORE IT TEACHES THIS\)/)
  })

  it('says what a page has them do alone too early', () => {
    const early = [{ do: 'Show it.', way: 'shown', teaches: 'slope', uses: [] }, { do: 'Find it.', way: 'alone', teaches: 'slope', uses: [] }]
    const chain = chainOf(course(page('text', 'A'), page('keypad', 'B')), null, { lessons: [{ steps: early }] })
    expect(chain.lessons[0]!.pages.map(({ lacks }) => lacks)).toEqual([[], ['did it together']])
    expect(chain.early).toBe(1)
  })

  it('takes a plan whose steps are sentences, and one with none', () => {
    const made = (steps?: unknown[]) => chainOf(course(page('keypad', 'How steep?')), null, { lessons: [{ ...(steps ? { steps } : {}) }] }).lessons[0]!.pages[0]!
    expect(made(['They count the steps.']).teaches).toBe('They count the steps.')
    expect(made()).toMatchObject({ teaches: null, uses: [], shows: 'How steep?' })
  })

  it('follows a page through its tries, and through a page that is taken out before it', () => {
    const [a, b, c] = [page('text', 'A'), page('keypad', 'B', { sameAs: '2' }), page('choose-one', 'C')]
    const better = page('keypad', 'B', { sameAs: '3' })
    const { lessons: [lesson] } = chainOf(course(better, c), trail([
      tried(1, 'refused', 3, [[0, a], [1, b], [2, c]], { problems: [{ at: 'pages[1].sameAs', message: 'Wrong.', fix: 'Work it out.' }, { at: 'pages', message: 'Too many.' }] }),
      tried(2, 'refused', 2, [[0, b], [1, c]], { problems: [{ at: 'pages[0]', message: 'Still wrong.' }] }),
      tried(3, 'saved', 2, [[0, better]], { version: 1 }),
    ]))
    expect(lesson!.pages[0]!.story).toEqual([
      { at: 1, what: 'refused', says: [{ problem: 'Wrong.', fix: 'Work it out.' }], changes: [] },
      { at: 2, what: 'refused', says: [{ problem: 'Still wrong.' }], changes: [] },
      { at: 3, what: 'changed', says: [], changes: [{ field: 'Answer', before: '2', after: '3' }] },
    ])
    expect(lesson!.pages[1]!.story).toEqual([])
    expect(lesson!.says).toEqual([{ at: 1, problem: 'Too many.' }])
  })

  it('starts the next try from the last one that was kept', () => {
    const [a, odd, b] = [page('text', 'A'), page('text', '?'), page('text', 'B')]
    const { lessons: [lesson] } = chainOf(null, trail([tried(1, 'refused', 1, [[0, a]]), tried(2, 'refused', 1, [[0, odd]], { lost: true }), tried(3, 'refused', 1, []), tried(4, 'refused', 1, [[0, b]])], { plan: { lessons: [{ id: 'one', name: 'Slope' }] } as never }))
    expect(lesson!.state).toBe('not-saved')
    expect(lesson!.pages[0]!.shows).toBe('B')
  })

  it('shows an edit made after it was saved', () => {
    const saved = { id: 'p1', ...page('text', 'Later') }
    const { lessons: [lesson] } = chainOf(course(saved), trail([tried(1, 'saved', 1, [[0, page('text', 'First')]])], {
      changes: [{ version: 2, at: 9, kind: 'edit', by: 'ai', summary: null, ops: [{ op: 'page.set', args: { lessonId: 'one', pageId: 'p1', input: { prompt: 'Later' } } }], was: [{ op: 'page.set', args: { lessonId: 'one', pageId: 'p1', kind: 'text', say: 'Hello.', input: { prompt: 'First' } } }] }],
    }))
    expect(lesson!.pages[0]!.story.at(-1)).toEqual({ at: 9, says: [],  what: 'edited', changes: [{ field: 'Question', before: 'First', after: 'Later' }] })
  })

  it('puts a change in plain words, whatever order its fields are in', () => {
    expect(whatChanged({ input: { a: 1, prompt: 'x' } }, { input: { prompt: 'x', a: 1 } })).toEqual([])
    const [change] = whatChanged(null, { input: { mistakes: [{ entry: '6', say: 'That is the gap.' }], choices: [] } })
    expect(change).toEqual({ field: 'Replies to Mistakes', before: null, after: '6: That is the gap.' })
  })
})
