import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// A browser that a script opens by itself can make a sound on somebody's computer and stay open when the script fails.
it('opens every browser through withBrowser, which is silent and always closes', () => {
  const scripts = readdirSync('scripts', { recursive: true, encoding: 'utf8' }).filter(file => /\.[cm]?[jt]s$/.test(file) && !/node_modules/.test(file) && !['browser.mjs', 'browser.test.ts'].includes(file))
  expect(scripts).toContain('play.mjs')
  expect(scripts.filter(file => /\.launch\w*\(/.test(readFileSync(`scripts/${file}`, 'utf8')))).toEqual([])
})
