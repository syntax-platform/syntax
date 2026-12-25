import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const SITE = join(process.cwd(), 'src/site')
const SMALL = /font-size:\s*(var\(--sx-text-(body|meta)\)|\d(\.\d+)?px|1[0-5](\.\d+)?px|0?\.\d+rem)/

it('never gives a typing box text an iPhone would zoom in on', () => {
  const small: string[] = []
  for (const file of readdirSync(SITE, { recursive: true }) as string[]) {
    if (!file.endsWith('.css') || file.includes(join('core', 'dev'))) continue
    const css = readFileSync(join(SITE, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    for (const [, selector, body] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
      const typed = selector!.split(',').some(one => /(input|textarea|-rename)(\.[\w-]+|:[\w-]+|\[[^\]]*\])*\s*$/.test(one.trim()))
      if (typed && SMALL.test(body!)) small.push(`${file}: ${selector!.trim()}`)
    }
  }
  // Use var(--sx-text-typed) instead.
  expect(small).toEqual([])
})
