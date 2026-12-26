import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

const SITE = path.resolve(__dirname, '..')
const files = readdirSync(SITE, { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.css'))

/** Splits outside of any brackets. */
function split(text: string, at: string): string[] {
  const parts = ['']
  let deep = 0
  for (const char of text) {
    if ('(['.includes(char)) deep += 1
    if (')]'.includes(char)) deep -= 1
    if (deep === 0 && at.includes(char)) parts.push('')
    else parts[parts.length - 1] += char
  }
  return parts.map(part => part.trim()).filter(Boolean)
}

/** Whether the last piece of a selector says which elements it is about, by anything in `by`. */
function isNamed(selector: string, by: RegExp): boolean {
  const last = split(selector, ' >~+').at(-1)!.replace(/::[\w-]+/g, '')
  const outside = last.replace(/:[\w-]+(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?/g, '')
  if (by.test(outside)) return true
  const either = /^:(?:is|where)\((.*)\)/.exec(last)
  return Boolean(either) && split(either![1]!, ',').every(one => isNamed(one, by))
}

/** A lesson's own parts are looked after apart. */
const OTHERS = /^lesson\/parts\//

const rules = files.flatMap(file => {
  const css = readFileSync(path.join(SITE, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  return [...css.matchAll(/([^{};]+)\{/g)]
    .flatMap(([, selectors]) => split(selectors!.trim(), ','))
    .filter(selector => /[ >]/.test(selector) && !selector.startsWith('@'))
    .map(selector => ({ file, selector: selector.replace(/\s+/g, ' ') }))
})
const list = (found: typeof rules) => found.map(({ file, selector }) => `${file}: ${selector}`).join('\n')

/** What has the whole page inside it. */
const WHOLE = /^(html|body|:root|#root|\.sx-shell|\.sx-site-root)(?![\w-])[^ ]*[[:]/

it('never has the whole page styled again because something began to move or a window opened', () => {
  // Name the elements instead of `*` or `:not(...)`. A change of any attribute in such a rule restyles everything there is.
  expect(list(rules.filter(({ selector }) => WHOLE.test(selector) && !isNamed(selector, /[.#[\w]/)))).toBe('')
})

it('names what it means after `:has(...)`', () => {
  // A browser keeps one list for all of `:has()`. With `*` in it, each press that adds something under any element that is
  // asked styles everything under that element again, and under the shell that is all of Syntax.
  expect(list(rules.filter(({ selector }) => above(selector).includes(':has(') && !isNamed(selector, /[.#[\w]/)))).toBe('')
})

it('never asks what the bar or the whole page has inside it', () => {
  // A browser looks at everything under an element that is asked `:has()` each time something under it is pressed.
  expect(list(rules.filter(({ selector }) => /(^html|^body|:root|\.sx-(shell|dock|places)[\w-]*)[^ >~+]*:has\(/.test(selector)))).toBe('')
})

it('never asks what a lesson or the frame of its pages has inside it', () => {
  // Every page that comes, goes or answers is inside them, and each time all of the lesson would be styled again. What they
  // hold they say themselves: `data-holds`, `data-book`, `data-typing`.
  expect(list(rules.filter(({ selector }) => /\.sx-lesson(-frame|-stages)?(?![\w-])[^ >~+]*:has\(/.test(selector)))).toBe('')
})

/** What changes on something large in the middle of a press. */
const CHANGES = /\[(data-open|data-unfolded|data-covered|data-travel|data-asleep|data-place|data-ground|aria-expanded|aria-current)\b/
const above = (selector: string) => split(selector, ' >~+').slice(0, -1).join(' ')

it('names what it means by a class where something opens, never by its tag', () => {
  // A browser keeps one list for each attribute: with `[data-open] > span` in any style sheet, whatever opens anywhere has
  // every `span` inside it styled again.
  expect(list(rules.filter(({ file, selector }) => CHANGES.test(above(selector)) && !OTHERS.test(file) && !isNamed(selector, /[.#[]/)))).toBe('')
})

it('leaves the name of a page that sleeps to the pages', () => {
  // A browser keeps one list for each attribute, for all of Syntax. When a lesson's tiles used this one too, `> *` in their
  // rules had both pages styled again from end to end at each change of page.
  expect(list(rules.filter(({ selector }) => selector.includes('data-asleep') && !/^[^ ]*\.sx-(kept-page|library-beside)\b/.test(selector)))).toBe('')
})

it('keeps what says that anything moves out of the styles', () => {
  // `data-travel` comes and goes with every movement, for the code that waits. The sheet has `data-sheet-moves`.
  expect(list(rules.filter(({ selector }) => selector.includes('data-travel')))).toBe('')
})
