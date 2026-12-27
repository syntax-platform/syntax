import { describe, expect, it } from 'vitest'
import { asShownIn, CANNOT_PLAY, canShow, LessonTypes, LessonEngine, standInFor, textType, type PageDoc } from '../src/index.js'
import { fillGapsType } from '../src/lesson-types/fill-gaps.js'
import { matchPairsType } from '../src/lesson-types/match-pairs.js'
import { courseLessonTypes } from '../src/parts/index.js'

const page = (kind: string, input: unknown, more: object = {}) => ({ id: 'p', kind, input, ...more }) as PageDoc
const old = { lessonTypes: new LessonTypes().register(textType) }
const bodyOf = (doc: PageDoc) => (doc.input as { body: string }).body

describe('a page where it cannot be played', () => {
  it('stands there in its words, for every kind there is, in the oldest rules there are', () => {
    for (const { kind, example } of courseLessonTypes().list()) {
      const stand = standInFor(page(kind, example))
      expect(new LessonEngine([stand], old.lessonTypes).skipped, kind).toEqual([])
      expect(bodyOf(stand).endsWith(CANNOT_PLAY), kind).toBe(true)
    }
  })

  it('keeps a page whatever is in it', () => {
    for (const input of [null, undefined, 7, [], { prompt: 3 }, { text: 'word '.repeat(4000) }, { title: 'T'.repeat(300), body: '' }]) {
      const stand = standInFor(page('made-in-2031', input, { before: [{ hologram: {} }, null, { text: 'A lamp hangs over a table.' }] }))
      expect(new LessonEngine([stand], old.lessonTypes).skipped).toEqual([])
      expect(bodyOf(stand)).toMatch(/^A lamp hangs over a table\./)
    }
  })

  it('says what the page says, cut after a whole sentence, and nothing twice where a button says it', () => {
    const ask = page('choose-one', { prompt: 'Which is heavier?' }, { before: [{ text: 'Two boxes.' }] })
    expect(bodyOf(standInFor(ask))).toBe(`Two boxes.\n\nWhich is heavier?\n\n${CANNOT_PLAY}`)
    expect(bodyOf(standInFor(ask, true))).toBe('Two boxes.\n\nWhich is heavier?')
    expect(bodyOf(standInFor(page('x', {}), true))).toBe(CANNOT_PLAY)
    expect(bodyOf(standInFor(page('passage', { text: 'The river moves a stone. '.repeat(100) })))).toMatch(/a stone\. \.\.\.\n\nThis page/)
  })

  it('knows a kind, its size and what stands above it', () => {
    const text = page('text', { body: 'Short.' })
    expect(canShow(text, old)).toBe(true)
    expect(canShow(page('text', { body: 'x'.repeat(1201) }), old)).toBe(false)
    expect(canShow(page('passage', { text: 'Long.' }), old)).toBe(false)
    expect(canShow({ ...text, before: [{ hologram: {} }] } as unknown as PageDoc, old)).toBe(false)
  })

  it('stays a question where a card knows only one tray of words for all the gaps', () => {
    const before = { lessonTypes: new LessonTypes().register(textType).register({ ...fillGapsType, example: { prompt: 'Finish it.', text: '___', answers: ['a'], extra: ['b'] }, input: fillGapsType.input.refine(q => !q.instead) as unknown as typeof fillGapsType.input }) }
    const own = page('fill-gaps', { prompt: 'Finish it.', text: 'Most were sold on ___, and then sales ___.', answers: ['Wed', 'fell'], instead: [['Mon', 'fell'], ['rose']], mistakes: [{ put: 'rose', say: 'Look at Thursday.' }] })
    const shown = asShownIn(own, before)
    expect(shown.input).toEqual({ prompt: 'Finish it.', text: 'Most were sold on ___, and then sales ___.', answers: ['Wed', 'fell'], extra: ['Mon', 'rose'], mistakes: [{ put: 'rose', say: 'Look at Thursday.' }] })
    expect(new LessonEngine([shown], before.lessonTypes).skipped).toEqual([])
    // With no wrong word of its own left there is nothing to choose between, so its words stand there.
    expect(asShownIn(page('fill-gaps', { ...own.input as object, instead: [['fell'], ['Wed']], mistakes: undefined }), before).kind).toBe('text')
  })

  it('stays a question where a card knows no hints on a pair', () => {
    const bare = matchPairsType.example.pairs.map(({ hint: _, ...pair }) => pair)
    const before = { lessonTypes: new LessonTypes().register(textType).register({ ...matchPairsType, example: { ...matchPairsType.example, pairs: bare }, input: matchPairsType.input.refine(q => q.pairs.every(pair => !pair.hint)) as unknown as typeof matchPairsType.input }) }
    const shown = asShownIn(page('match-pairs', matchPairsType.example), before)
    expect(shown).toEqual(page('match-pairs', { ...matchPairsType.example, pairs: bare }))
    expect(new LessonEngine([shown], before.lessonTypes).skipped).toEqual([])
    expect(asShownIn(shown, before)).toBe(shown)
  })
})
