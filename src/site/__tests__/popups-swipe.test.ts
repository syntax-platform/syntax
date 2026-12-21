import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SITE = join(process.cwd(), 'src/site')

/** The files that may draw a pop-up themselves, each with its reason. Everything else uses the shared ones. */
const ALLOWED: Record<string, string> = {
  'ui/sheet/Sheet.tsx': 'the shared sheet',
  'ui/menu/Menu.tsx': 'the shared menu; a sheet on a phone',
  'ui/dialog/ConfirmDialog.tsx': 'the shared dialog; a sheet on a phone',
  'ai/AiActivityButton.tsx': 'a panel on a desk only; a sheet on a phone',
  'create/flow/FlowPanel.tsx': 'a panel on a desk only; a sheet on a phone',
  'library/carousel/MedalOverlay.tsx': 'full-screen card unlock overlay on desk; a sheet on a phone',
  'osuShell/SettingsOverlay.tsx': 'left-edge osu! settings drawer on desk; a sheet on a phone',
  'create/flow/Stage.tsx': 'the opened page of a course, the whole screen, with its own Back',
  'deprecated/canvas/CanvasLayer.tsx': 'the drawing space, the whole screen, with its own way out',
  'core/dev/LogViewer.tsx': 'a tool for builders, not on the released site',
  'core/dev/DevStatePanel.tsx': 'a tool for builders, not on the released site',
}

function sources(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(path)
    return entry.name.endsWith('.tsx') && !entry.name.endsWith('.test.tsx') ? [path] : []
  })
}

describe('Every pop-up closes with a swipe down on a phone (N93)', () => {
  it('no file draws a dialog or a menu of its own', () => {
    const drawn = sources(SITE)
      .filter(path => /<[a-z][\w.]*\s[^<>]*?role="(dialog|menu)"|from 'vaul'|@radix-ui\/react-dialog/.test(readFileSync(path, 'utf8')))
      .map(path => relative(SITE, path))
      .filter(path => !(path in ALLOWED))
    expect(drawn).toEqual([])
  })

  it('the shared menu and dialog are the sheet on a phone', () => {
    for (const file of ['ui/menu/Menu.tsx', 'ui/dialog/ConfirmDialog.tsx']) {
      const text = readFileSync(join(SITE, file), 'utf8')
      expect(text).toMatch(/usePhone\(\)/)
      expect(text).toMatch(/<Sheet /)
    }
  })
})
