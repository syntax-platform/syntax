import { describe, expect, it } from 'vitest'
import type { PageDoc } from '../src/doc.js'
import { bestLooked, joinedPages, lookedNotes, onlySplit, splitPages, unclear, withChanges } from '../src/second-look.js'

const text = (body: string) => ({ id: 't', kind: 'text', input: { body } }) as PageDoc

describe('the second look', () => {
  it('marks the sentences it is sure are not simple and clear, and leaves clear ones alone', () => {
    const marked = unclear('The loop decides when to stop. Since $2x + 3 = 11$ gives $2x = 8$, we get $x = 4$. Why does it stop? It prints 3 lines.')
    expect(marked.map(({ sentence }) => sentence)).toEqual(['The loop decides when to stop.', 'Since $2x + 3 = 11$ gives $2x = 8$, we get $x = 4$.', 'Why does it stop?'])
    expect(marked[1]!.why).toMatch(/Maths is run into it/)
    expect(unclear('This graph is a U shape. Its lowest point is called the **vertex**. Here, the vertex is at $(2, 1)$.')).toEqual([])
    expect(unclear('You can read the vertex from the equation.\n$y = (x - 2)^2 + 1$\nThe 2 tells you how far right it is.')).toEqual([])
  })

  it('marks bullets that are one sentence in pieces, and maths before any words', () => {
    const [first, bullets] = unclear('$y = (x - 2)^2 + 1$\n- $x = 1$ gives $y = 2$\n- $x = 2$ gives $y = 1$\nThe lowest point is $(2, 1)$.')
    expect(first!.sentence).toBe('$y = (x - 2)^2 + 1$')
    expect(bullets!.why).toMatch(/Bullets that are one sentence in pieces/)
    expect(unclear('To read 17:45:\n- Take 12 from the hours.\n- Keep the minutes, and add "pm".')).toEqual([])
  })

  it('makes a change in place, and keeps the indents of a program', () => {
    const said = 'The loop decides when to stop.\n\n```python\nfor i in range(3):\n    print(i)\n```'
    const { text: now, missing } = withChanges(said, [{ sentence: 'The loop decides when to stop.', becomes: 'The loop stops after 3 turns.' }, { sentence: 'Not there.', becomes: '' }])
    expect(now).toBe('The loop stops after 3 turns.\n\n```python\nfor i in range(3):\n    print(i)\n```')
    expect(missing).toEqual(['Not there.'])
  })

  it('sends back what is left, and after the last try keeps a fix only if it lost nothing', () => {
    const pages = [text('The loop decides when to stop. It stops at **three**.')]
    const { texts, notes } = lookedNotes(pages, [{ at: 0, changes: [{ sentence: 'It stops at **three**.', becomes: 'It stops.' }] }])
    expect(notes.get(0)!.join(' ')).toMatch(/lost "\*\*three\*\*"/)
    expect(notes.get(0)!.join(' ')).toMatch(/acts like a person/)
    expect(bestLooked(pages, texts).size).toBe(0)
    const fixed = lookedNotes(pages, [{ at: 0, changes: [{ sentence: 'The loop decides when to stop.', becomes: 'The loop runs 3 times.' }] }])
    expect(fixed.notes.size).toBe(0)
    expect(bestLooked(pages, fixed.texts).get(0)).toBe('The loop runs 3 times. It stops at **three**.')
  })

  it('lets a fix start a new page, and joins it back when the lesson has no room', () => {
    const ask = { id: 'q', kind: 'write-code', input: { prompt: 'Print 3.', teach: 'A loop runs lines again.\n---\nIt stops when its condition is false.' } } as unknown as PageDoc
    const pages = [text('This graph is a U shape.\n---\nYou can read the vertex from the equation.'), ask]
    const split = splitPages(pages)
    expect(split.map(page => [page.kind, (page.input as { body?: string; teach?: string }).body ?? (page.input as { teach: string }).teach])).toEqual([
      ['text', 'This graph is a U shape.'], ['text', 'You can read the vertex from the equation.'], ['text', 'A loop runs lines again.'], ['write-code', 'It stops when its condition is false.'],
    ])
    expect((joinedPages(pages)[0]!.input as { body: string }).body).toBe('This graph is a U shape.\n\nYou can read the vertex from the equation.')
    expect(unclear('$y = x^2$\n---\n$y = x^2$')).toHaveLength(2)
  })

  it('does not mark a plain because or so with its one cause', () => {
    expect(unclear('Light bends when it comes out of water, so the straw looks bent to anyone who looks at it from the side.')).toEqual([])
    expect(unclear('The cork is lighter, so it rises, and the stone is heavier, so it sinks.')[0]!.why).toMatch(/It says two things/)
  })

  it('tells a fix that only adds full stops from one that says it plainly', () => {
    const sentence = 'Python counts from 0, so the first item is at index 0, the second at index 1, and so on.'
    expect(onlySplit({ sentence, becomes: 'Python counts from 0. The first item is at index 0. The second item is at index 1.' })).toBe(true)
    expect(onlySplit({ sentence, becomes: 'Counting in Python starts at 0.' })).toBe(false)
    const { notes } = lookedNotes([text(sentence)], [{ at: 0, changes: [{ sentence, becomes: 'Python counts from 0. The first item is at index 0. The second item is at index 1.' }] }])
    expect(notes.get(0)!.join(' ')).toMatch(/you split it/)
  })

  it('marks what is sure about order: a word used before it is named, two names for one turn, and something said twice', () => {
    const page = 'Each pass adds 1 to the total. The total is a running sum. After each run the **total** grows. The loop adds one to the total on every single pass through the numbers. The loop adds one to the total on every pass through the numbers.'
    const why = unclear(page).map(({ why }) => why).join(' ')
    expect(why).toMatch(/"total" is used here, before it is named/)
    expect(why).toMatch(/"pass" and "run"/)
    expect(why).toMatch(/It says again what/)
    expect(unclear('The loop adds one to the total on every pass through the numbers here.', ['The loop adds one to the total on every pass through the numbers.']).map(({ why }) => why)).toEqual(['An earlier page says this already. Leave it out, or take it further.'])
  })
})
