import { describe, expect, it } from 'vitest'
import type { PageDoc } from '../src/doc.js'
import { bestLooked, lookedNotes, unclear, withChanges } from '../src/second-look.js'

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
})
