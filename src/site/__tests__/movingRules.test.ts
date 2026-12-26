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

/** Whether the last piece of a selector says which elements it is about: a class, a tag, an id or an attribute. */
function isNamed(selector: string): boolean {
  const last = split(selector, ' >~+').at(-1)!.replace(/::[\w-]+/g, '')
  const outside = last.replace(/:[\w-]+(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?/g, '')
  if (/[.#[\w]/.test(outside)) return true
  const either = /^:(?:is|where)\((.*)\)/.exec(last)
  return Boolean(either) && split(either![1]!, ',').every(isNamed)
}

/** What has the whole page inside it. */
const WHOLE = /^(html|body|:root|#root|\.sx-shell|\.sx-site-root)(?![\w-])[^ ]*[[:]/

it('never has the whole page styled again because something began to move or a window opened', () => {
  const found = files.flatMap(file => {
    const css = readFileSync(path.join(SITE, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    return [...css.matchAll(/([^{};]+)\{/g)]
      .flatMap(([, selectors]) => split(selectors!.trim(), ','))
      .filter(selector => WHOLE.test(selector) && /[ >]/.test(selector) && !isNamed(selector))
      .map(selector => `${file}: ${selector.replace(/\s+/g, ' ')}`)
  })
  // Name the elements instead of `*` or `:not(...)`. A change of any attribute in such a rule restyles everything there is.
  expect(found).toEqual([])
})
