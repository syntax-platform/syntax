import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { POPUPS } from '../core/dev/popups'

const SITE = join(process.cwd(), 'src/site')

/** The files that may draw a pop-up themselves, each with its reason. Everything else uses the shared ones. */
const ALLOWED: Record<string, string> = {
  'ui/menu/Menu.tsx': 'the shared menu; a sheet on a phone',
  'create/flow/FlowPanel.tsx': 'a panel on a desk only; a sheet on a phone',
  'library/medal/MedalOverlay.tsx': 'full-screen card unlock overlay on desk; a sheet on a phone',
  'create/flow/Stage.tsx': 'the opened page of a course, the whole screen, with its own Back',
  'deprecated/canvas/CanvasLayer.tsx': 'the drawing space, the whole screen, with its own way out',
  'core/dev/LogViewer.tsx': 'a tool for builders, not on the released site',
  'core/dev/DevStatesList.tsx': 'a tool for builders, not on the released site',
}

const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : files(path)
    return entry.name.endsWith('.tsx') && !entry.name.endsWith('.test.tsx') ? [path] : []
  })
const sources = files(SITE).map(path => ({ path: relative(SITE, path), text: readFileSync(path, 'utf8') }))

describe('Pop-ups', () => {
  it('all close with a swipe down on a phone (N93): no file draws a dialog or a menu of its own', () => {
    const drawn = sources
      .filter(({ text }) => /<[a-z][\w.]*\s[^<>]*?role=("(dialog|menu)"|\{[^}]*'(dialog|menu)')|from 'vaul'|from '@radix-ui/.test(text))
      .map(({ path }) => path)
      .filter(path => !(path in ALLOWED))
    expect(drawn.filter(path => path !== 'ui/sheet/Sheet.tsx')).toEqual([])
    for (const file of ['ui/menu/Menu.tsx', 'create/flow/FlowPanel.tsx', 'library/medal/MedalOverlay.tsx']) {
      expect(sources.find(({ path }) => path === file)?.text).toMatch(/usePhone\(\)[\s\S]*<Sheet\b/)
    }
  })

  it('stack only where that was chosen, and every one is on the list', () => {
    const uses = sources.filter(({ path, text }) => /<Sheet\s/.test(text) && !path.startsWith('core/dev/'))
    const chosen = Object.fromEntries(POPUPS.flatMap(item => item.files.map(file => [file, item.stacks])))
    const found = Object.fromEntries(uses.map(({ path, text }) => [path, /\sstacks(?=[\s>])/.test(text)]))
    expect(found).toEqual(chosen)
  })
})
