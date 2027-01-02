import { aloud, type Pointed } from '@syntax-platform/course/aloud'
import { expect, it } from 'vitest'
import { thingNamed, thingsIn } from './pointing'
import { placesOf, wordsOn } from './words'

const FROM = { left: 0, top: 0 } as DOMRect
// jsdom lays nothing out.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
const page = (html: string) => { const on = document.createElement('div'); on.innerHTML = html; document.body.replaceChildren(on); return on }

it('finds each word that is said where it stands, past a sum and a program', () => {
  const on = page('<div class="sx-page-text"><p>Put <span class="katex"><span>x</span><span>=3</span></span>, then <strong>add</strong>.</p></div>')
  const words = wordsOn(on)
  expect(words.map(({ text }) => text)).toEqual(['Put', '$,', 'then', 'add.'])
  const [row] = placesOf(aloud('Put $x=3$, then **add**.'), words)
  expect(row!.map(place => place?.bare.toString())).toEqual(['Put', 'x=3', 'then', 'add'])
})

it('follows the newest move of a worked example, and not the same words above it', () => {
  const move = (when: string, sum: string, why: string) => `<li data-move="${when}"><span class="katex">${sum}</span><span class="katex">=4</span><span class="sx-step-note">${why}</span></li>`
  const on = page(`<div class="sx-page-text"><div data-move="past"><p>Both sides are <span class="katex">y</span>.</p></div><ol>${move('past', 'x+1', 'take 1 from both sides')}${move('now', 'x', 'take 1 from both sides')}${move('later', 'y', 'take 1 from both sides')}</ol></div>`)
  const places = placesOf(aloud('$x=4$ (take 1 from both sides)'), wordsOn(on)).flat()
  const newest = on.querySelector('[data-move=now]')!
  expect(places).toHaveLength(6)
  expect(places.every(place => place && newest.contains(place.range.startContainer))).toBe(true)
})

it('goes round the sign in the program that a word names', () => {
  const on = page('<div class="sx-page-text"><p>The equals sign is in the brackets.</p><div class="sx-code-panel"><div class="sx-code-line"><span class="sx-code-number">1</span>a = (b == 2)</div></div></div>')
  const words = wordsOn(on), [row] = placesOf(aloud('The equals sign is in the brackets.'), words)
  expect([...thingsIn(on, FROM, aloud('The equals sign is in the brackets.')[0]!.words, row!).keys()]).toEqual([1, 6])
})

it('finds what a sentence that is only said names', () => {
  const on = page('<div class="sx-page-text"><p>Take three from both sides of <span class="katex">3x+3=12</span> now.</p><svg data-plane="0 10 0 10 0 100 0 100" viewBox="0 0 100 100"></svg><div class="sx-code-panel"><div class="sx-code-line">print(1)</div></div></div>')
  const [sentence] = aloud('Take three from both sides of $3x+3=12$ now.'), [row] = placesOf([sentence!], wordsOn(on))
  const named = (point: Pointed) => thingNamed(on, FROM, point, sentence!.words, row!)
  expect(named({ on: 'words', words: 'both sides' })?.pen).toBe('under')
  expect(named({ on: 'words', words: '3x + 3 = 12' })?.pen).toBe('round')
  expect(named({ on: 'line', line: 1, code: 'print(1)' })?.pen).toBe('round')
  expect(named({ on: 'place', x: 2, y: 5 })?.box).toMatchObject({ w: 16, h: 16 })
  expect(named({ on: 'place', x: 2, y: 50 })).toBeNull()
  expect(named({ on: 'words', words: 'something else' })).toBeNull()
})

it('shows the whole picture that a word names, whatever draws it', () => {
  const on = page('<div class="sx-page-text"><p>Look at the graph now.</p></div><i data-picture></i><div data-picture data-testid="anything"><svg data-picture></svg></div>')
  const words = aloud('Look at the graph now.')[0]!.words, wide = on.querySelector<HTMLElement>('div[data-picture]')!
  wide.getBoundingClientRect = () => new DOMRect(20, 40, 300, 200)
  const [row] = placesOf(aloud('Look at the graph now.'), wordsOn(on))
  expect([...thingsIn(on, FROM, words, row!)]).toEqual([[3, { box: { x: 20, y: 40, w: 300, h: 200 }, large: true }]])
})

it('stays in the line of the program that a sentence names, and shows nothing for what is not there', () => {
  const say = 'In the last line, `typed` has no quotes.'
  const on = page('<div class="sx-page-text"><p>In the last line, <code class="sx-code">typed</code> has no quotes.</p><div class="sx-code-panel"><div class="sx-code-line">typed = input("Word? ")</div><div class="sx-code-line">print(typed)</div></div></div>')
  const rects = Range.prototype.getClientRects
  Range.prototype.getClientRects = function () {
    const line = this.startContainer.parentElement!.closest('.sx-code-line')
    return [new DOMRect(this.startOffset, line ? [...line.parentElement!.children].indexOf(line) * 30 : 500, 5, 20)] as unknown as DOMRectList
  }
  const [sentence] = aloud(say), [row] = placesOf([sentence!], wordsOn(on)), things = [...thingsIn(on, FROM, sentence!.words, row!)]
  Range.prototype.getClientRects = rects
  expect(things.map(([word, { box }]) => [word, box.x, box.y])).toEqual([[4, 6, 30]])
})
