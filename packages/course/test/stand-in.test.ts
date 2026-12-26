import { describe, expect, it } from 'vitest'
import { asShownIn, CANNOT_PLAY, canShow, KindRegistry, LessonEngine, standInFor, textKind, type PageDoc } from '../src/index.js'
import { fillGapsKind } from '../src/kinds/fill-gaps.js'
import { matchPairsKind } from '../src/kinds/match-pairs.js'
import { courseKinds } from '../src/parts/index.js'

const page = (kind: string, input: unknown, more: object = {}) => ({ id: 'p', kind, input, ...more }) as PageDoc
const old = { kinds: new KindRegistry().register(textKind) }
const bodyOf = (doc: PageDoc) => (doc.input as { body: string }).body

describe('a page where it cannot be played', () => {
  it('stands there in its words, for every kind there is, in the oldest rules there are', () => {
    for (const { kind, example } of courseKinds().list()) {
      const stand = standInFor(page(kind, example))
      expect(new LessonEngine([stand], old.kinds).skipped, kind).toEqual([])
      expect(bodyOf(stand).endsWith(CANNOT_PLAY), kind).toBe(true)
    }
  })

  it('keeps a page whatever is in it', () => {
    for (const input of [null, undefined, 7, [], { prompt: 3 }, { text: 'word '.repeat(4000) }, { title: 'T'.repeat(300), body: '' }]) {
      const stand = standInFor(page('made-in-2031', input, { before: [{ hologram: {} }, null, { text: 'A lamp hangs over a table.' }] }))
      expect(new LessonEngine([stand], old.kinds).skipped).toEqual([])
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
    const before = { kinds: new KindRegistry().register(textKind).register({ ...fillGapsKind, example: { prompt: 'Finish it.', text: '___', answers: ['a'], extra: ['b'] }, input: fillGapsKind.input.refine(q => !q.instead) as unknown as typeof fillGapsKind.input }) }
    const own = page('fill-gaps', { prompt: 'Finish it.', text: 'Most were sold on ___, and then sales ___.', answers: ['Wed', 'fell'], instead: [['Mon', 'fell'], ['rose']], mistakes: [{ put: 'rose', say: 'Look at Thursday.' }] })
    const shown = asShownIn(own, before)
    expect(shown.input).toEqual({ prompt: 'Finish it.', text: 'Most were sold on ___, and then sales ___.', answers: ['Wed', 'fell'], extra: ['Mon', 'rose'], mistakes: [{ put: 'rose', say: 'Look at Thursday.' }] })
    expect(new LessonEngine([shown], before.kinds).skipped).toEqual([])
    // With no wrong word of its own left there is nothing to choose between, so its words stand there.
    expect(asShownIn(page('fill-gaps', { ...own.input as object, instead: [['fell'], ['Wed']], mistakes: undefined }), before).kind).toBe('text')
  })

  it('stays a question where a card knows no hints on a pair', () => {
    const bare = matchPairsKind.example.pairs.map(({ hint: _, ...pair }) => pair)
    const before = { kinds: new KindRegistry().register(textKind).register({ ...matchPairsKind, example: { ...matchPairsKind.example, pairs: bare }, input: matchPairsKind.input.refine(q => q.pairs.every(pair => !pair.hint)) as unknown as typeof matchPairsKind.input }) }
    const shown = asShownIn(page('match-pairs', matchPairsKind.example), before)
    expect(shown).toEqual(page('match-pairs', { ...matchPairsKind.example, pairs: bare }))
    expect(new LessonEngine([shown], before.kinds).skipped).toEqual([])
    expect(asShownIn(shown, before)).toBe(shown)
  })
})
