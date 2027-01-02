import { aloud } from '@syntax-platform/course/aloud'
import { expect, it } from 'vitest'
import { placesOf, pointsAt, wordsOn } from './words'

const page = (html: string) => { const on = document.createElement('div'); on.innerHTML = html; document.body.replaceChildren(on); return on }

it('finds each word that is said where it stands, past a sum and a program', () => {
  const on = page('<div class="sx-page-text"><p>Put <span class="katex"><span>x</span><span>=3</span></span>, then <strong>add</strong>.</p></div>')
  const words = wordsOn(on)
  expect(words.map(({ text }) => text)).toEqual(['Put', '$,', 'then', 'add.'])
  const [row] = placesOf(aloud('Put $x=3$, then **add**.'), words)
  expect(row!.map(place => place?.bare.toString())).toEqual(['Put', 'x=3', 'then', 'add'])
})

it('goes round the sign in the program that a word names', () => {
  const on = page('<div class="sx-page-text"><p>The equals sign is in the brackets.</p><div class="sx-code-panel"><div class="sx-code-line"><span class="sx-code-number">1</span>a = (b == 2)</div></div></div>')
  const words = wordsOn(on), [row] = placesOf(aloud('The equals sign is in the brackets.'), words)
  const shown = [...pointsAt(on, row!).values()].map(one => ('rings' in one ? one.rings.toString() : 'picture'))
  expect(shown).toEqual(['=', '(b == 2)'])
})
