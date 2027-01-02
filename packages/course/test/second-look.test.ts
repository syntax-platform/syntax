import { describe, expect, it } from 'vitest'
import type { PageDoc } from '../src/doc.js'
import { bestLooked, joinedPages, lookedNotes, onlySplit, packed, splitPages, unclear, unshownCalls, unshownChange, unshownNext } from '../src/second-look.js'

const text = (body: string) => ({ id: 't', kind: 'text', input: { body } }) as PageDoc

describe('the second look', () => {
  it('marks the sentences it is sure are not simple and clear, and leaves clear ones alone', () => {
    const marked = unclear('The loop decides when to stop. Since $2x + 3 = 11$ gives $2x = 8$, we get $x = 4$. Why does it stop? It prints 3 lines.')
    expect(marked.map(({ sentence }) => sentence)).toEqual(['The loop decides when to stop.', 'Since $2x + 3 = 11$ gives $2x = 8$, we get $x = 4$.', 'Why does it stop?'])
    expect(marked[1]!.why).toMatch(/Maths is run into it/)
    expect(unclear('This graph is a U shape. Its lowest point is called the **vertex**. Here, the vertex is at $(2, 1)$.')).toEqual([])
    expect(unclear('You can read the vertex from the equation.\n$y = (x - 2)^2 + 1$\nThe 2 tells you how far right it is.')).toEqual([])
  })

  it('asks a page that says several things for a page each, and knows the same page in fewer, longer sentences', () => {
    const long = 'Scope is where a variable can be used. A variable exists only inside the braces where it was made. A method has its own variables. A loop variable ends with its loop. A block can stand alone or belong to an if, a while or a for, and its variables end with it too. A class has its own fields, and every method in it can use them. A field lives as long as its object does, so it keeps its value between calls.'
    expect(unclear(long)[0]!.why).toMatch(/^It tells 8\d words\. This page says several things\. Give each its own page/)
    expect(unclear('A stretched spring pulls back, and its pull grows in step with its stretch. This is Hooke\'s law.')).toEqual([])
    expect(unclear('With no air in the way, everything near the ground falls the same way, heavy or light, speeding up as it goes.')).toEqual([])
    expect(packed(long, 'Scope is where a variable can be used, until its braces close, ending with its loop or method.')).toBe(true)
    expect(packed(long, 'Scope is where a variable can be used.\n---\nA loop variable ends with its loop.')).toBe(false)
    expect(lookedNotes([text(long)], [{ at: 0, page: 'Scope is where a variable can be used, until its braces close, ending with its loop or method.' }]).notes.get(0)!.join(' ')).toMatch(/fewer, longer sentences/)
  })

  it('knows a question that asks for code no page has shown working', () => {
    const write = (solution: string, code = 'scores = {"ana": 91}\n') => ({ id: 'w', kind: 'write-code', input: { prompt: 'Print every name and score.', language: 'python', code, solution } }) as unknown as PageDoc
    const asks = write('scores = {"ana": 91}\nfor name, score in scores.items():\n    print(name, score)')
    expect(unshownCalls([text('A dictionary pairs a name with a value.'), asks], 1)).toEqual(['.items()'])
    expect(unshownNext([text('A dictionary pairs a name with a value.'), asks], 0)).toMatch(/asks for `.items\(\)`, and no page shows it working/)
    const shown = text('```python\nfor name, score in {"ana": 91}.items():\n    print(name, score)\n```\nThis prints `ana 91`.')
    expect(unshownCalls([shown, asks], 1)).toEqual([])
    expect(unshownCalls([text('Write your own.'), write('def total(xs):\n    return sum(xs)\nprint(total([1]))', '')], 1)).toEqual(['sum()'])
  })

  it('knows a question with a value that changes itself, where no page has explained one', () => {
    const run = { id: 'r', kind: 'run-code', input: { prompt: 'Which sign?', language: 'python', code: 'guess = 2\nwhile guess ___ 5:\n    guess = guess + 1\n' } } as unknown as PageDoc
    const loops = text('A `while` block runs again and again.\n\n```python\nwhile guess != secret:\n    guess = int(input())\n```')
    const order = { id: 'o', kind: 'put-in-order', input: { prompt: 'In order?', items: [] } } as unknown as PageDoc
    expect(unshownChange([loops, order, run], 0)).toMatch(/has `guess = guess \+ 1`/)
    expect(unshownChange([loops, order, text('Another idea.'), run], 0)).toBeNull()
    expect(unshownChange([text('`score` is 2. After `score = score + 1` it is 3.'), loops, run], 1)).toBeNull()
    expect(unshownChange([loops, { ...run, input: { ...run.input as object, code: 'total = price + 1\nif a == a2 + 1:\n' } } as PageDoc], 0)).toBeNull()
    expect(unshownChange([text('Two lines.'), { id: 's', kind: 'solution', input: { solution: ['x = x + 1'] } } as unknown as PageDoc], 0)).toBeNull()
  })

  it('marks bullets that are one sentence in pieces, and maths before any words', () => {
    const [first, bullets] = unclear('$y = (x - 2)^2 + 1$\n- $x = 1$ gives $y = 2$\n- $x = 2$ gives $y = 1$\nThe lowest point is $(2, 1)$.')
    expect(first!.sentence).toBe('$y = (x - 2)^2 + 1$')
    expect(bullets!.why).toMatch(/Bullets that are one sentence in pieces/)
    expect(unclear('To read 17:45:\n- Take 12 from the hours.\n- Keep the minutes, and add "pm".')).toEqual([])
  })

  it('takes a page said again, keeps a good page that was not sent, and sends back a marked one', () => {
    const ask = { id: 'q', kind: 'keypad', input: { prompt: 'What does the **loop** print?' } } as unknown as PageDoc
    const pages = [text('A **loop** runs lines again.\n\n```python\nfor i in range(3):\n    print(i)\n```'), ask, text('It prints 0, 1 and 2.'), text('The loop decides when to stop.')]
    const { texts, notes } = lookedNotes(pages, [{ at: 0, wrong: 'no program shown', page: 'This runs its lines again and again.' }])
    expect(notes.get(0)!.join(' ')).toMatch(/It lost "```python[\s\S]*"\*\*loop\*\*"|It lost "```python/)
    expect(notes.get(0)!.join(' ')).toMatch(/loop/)
    expect(notes.has(2)).toBe(false)
    expect(notes.get(3)!.join(' ')).toMatch(/Syntax marked this page[\s\S]*acts like a person/)
    expect(bestLooked(pages, texts).size).toBe(0)
    const kept = '```python\nfor i in range(3):\n    print(i)\n```\nThis **loop** runs its line three times.'
    const fixed = lookedNotes(pages, [{ at: 0, page: kept }, { at: 3, page: 'The loop stops after 3 turns.' }])
    expect(fixed.notes.size).toBe(0)
    expect(bestLooked(pages, fixed.texts).get(0)).toBe(kept)
  })

  it('refuses a new page that points back or is one thin line, and a name given before the thing', () => {
    const pages = [text('A plant needs water and light to grow well in a pot.')]
    const { notes } = lookedNotes(pages, [{ at: 0, page: 'A plant needs water and light to grow.\n---\nThese make sugar in the leaf, which feeds it.' }])
    expect(notes.get(0)!.join(' ')).toMatch(/A new page has to make sense on its own/)
    expect(unclear('A **while loop** runs its lines again and again.').map(({ why }) => why)).toEqual(['It names "while loop" before the page shows what it is. Show the thing first, then name it.'])
    expect(unclear('```python\nwhile x < 3:\n    x += 1\n```\nThis is a **while loop**.')).toEqual([])
    expect(unclear('The part in brackets after `if` is the **condition**.')).toEqual([])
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

  it('tells a page that only adds full stops from one that says it plainly', () => {
    const said = 'Python counts from 0, so the first item is at index 0, the second at index 1, and so on.'
    expect(onlySplit(said, 'Python counts from 0. The first item is at index 0. The second item is at index 1.')).toBe(true)
    expect(onlySplit(said, 'Counting in Python starts at 0.')).toBe(false)
    const { notes } = lookedNotes([text(said)], [{ at: 0, page: 'Python counts from 0. The first item is at index 0. The second item is at index 1.' }])
    expect(notes.get(0)!.join(' ')).toMatch(/You split it/)
  })

  it('marks what is sure about order: a word used before it is named, two names for one turn, and something said twice', () => {
    const page = 'Each pass adds 1 to the sum. The total is a running sum. After each run the **total** grows. The loop adds one to the total on every single pass through the numbers. The loop adds one to the total on every pass through the numbers.'
    const why = unclear(page).map(({ why }) => why).join(' ')
    expect(why).toMatch(/"total" is used here, before it is named/)
    expect(why).toMatch(/"pass" and "run"/)
    expect(why).toMatch(/It says again what/)
    expect(unclear('The loop adds one to the total on every pass through the numbers here.', ['The loop adds one to the total on every pass through the numbers.']).map(({ why }) => why)).toEqual(['An earlier page says this already. Leave it out, or take it further.'])
  })

  it('marks another case that is named after the sums and never worked out', () => {
    const sums = 'Add the tops.\n$\\frac{1}{5} + \\frac{2}{5}$\n$\\frac{3}{5}$'
    const why = (text: string) => unclear(text).map(({ why }) => why).join(' ')
    expect(why(`${sums}\nYou have three fifths. If the bottoms are different, make them the same first.`)).toMatch(/never shows one worked out/)
    expect(why(`${sums}\nNow suppose one bottom is 4.\n$\\frac{1}{4}$`)).toMatch(/never shows one worked out/)
    expect(why(`${sums}\nYou have three fifths.`)).toBe('')
  })
})
