import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  document.body.innerHTML = ''
  delete document.documentElement.dataset.boot
  vi.resetModules()
})

it('takes the styles of the page before a refresh away with its picture', async () => {
  document.body.innerHTML = '<div id="root"></div><div id="boot"></div><div id="boot-styles"><link rel="stylesheet" href="/assets/older.css#still"></div>'
  document.documentElement.dataset.boot = 'still'
  const { leaveBoot } = await import('./boot')
  await leaveBoot()
  expect(document.getElementById('boot')).toBeNull()
  expect(document.querySelectorAll('body link')).toHaveLength(0)
})

it('has a place of their own for them in the first page', () => {
  expect(readFileSync(join(__dirname, '../../../index.html'), 'utf8')).toContain('<div id="boot-styles">')
})
