// Renders contact sheets of every face and every state, light and dark, by
// running the original bloub engine through the pixel renderer.
// Run: node packages/pixel-sema/scripts/render-sheet.mjs
import './register-ts.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const { IndexedCanvas, textWidth } = await import('../../../scripts/lib/pixel-canvas.mjs')
const { GRID_H, GRID_W, PALETTES, PIXEL_EXPRESSIONS, PIXEL_STATES, PixelSemaEngine } = await import('../src/core.ts')

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', 'docs')
mkdirSync(outDir, { recursive: true })

const THEMES = {
  light: { bg: '#f6f7fb', label: '#5b6480' },
  dark: { bg: '#11141d', label: '#9aa3bd' },
}
const CELL_W = GRID_W + 6
const CELL_H = GRID_H + 10
const COLS = 8

/** Runs an engine from t = 0 to `at` at 30 frames per second and returns the last frame. */
export function settle(setup, at) {
  const engine = new PixelSemaEngine({ seed: 7 })
  setup(engine, 0)
  let frame = null
  for (let t = 0; t <= at + 1e-9; t += 1 / 30) frame = engine.frame(t)
  return frame
}

function sheet(items, render, file) {
  const rows = Math.ceil(items.length / COLS)
  const panelW = COLS * CELL_W + 8
  const panelH = rows * CELL_H + 8
  const canvas = new IndexedCanvas(panelW * 2, panelH)
  const frames = items.map(render)
  Object.entries(THEMES).forEach(([theme, colors], p) => {
    const ox = p * panelW
    canvas.fillRect(ox, 0, panelW, panelH, colors.bg)
    items.forEach((item, i) => {
      const cx = ox + 4 + (i % COLS) * CELL_W
      const cy = 4 + Math.floor(i / COLS) * CELL_H
      canvas.drawFrame(frames[i], cx + 3, cy, PALETTES[theme])
      const label = item.label.toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim()
      canvas.text(label, cx + Math.floor((CELL_W - textWidth(label)) / 2), cy + GRID_H + 2, colors.label)
    })
  })
  const path = join(outDir, file)
  writeFileSync(path, canvas.toPng(4))
  console.log(`wrote ${path}`)
}

// Faces: settle past the mood morph, at a moment with the eyes open.
sheet(PIXEL_EXPRESSIONS, (e) => settle((g, t) => g.setExpression(e.id, t), 1.0), 'faces.png')
// States: a moment into each animation.
sheet(PIXEL_STATES, (s) => settle((g, t) => g.setState(s.id, t), 1.1), 'states.png')
// Turns: the head following a cursor around.
const turns = [
  { label: 'left', look: { x: -1, y: 0 } },
  { label: 'up left', look: { x: -0.8, y: -0.8 } },
  { label: 'up', look: { x: 0, y: -1 } },
  { label: 'front', look: { x: 0, y: 0 } },
  { label: 'down', look: { x: 0, y: 1 } },
  { label: 'right', look: { x: 1, y: 0 } },
  { label: 'down right', look: { x: 0.8, y: 0.8 } },
  { label: 'roaming', look: null },
]
sheet(turns, (v) => settle((g) => g.setLookTarget(v.look), 1.0), 'turns.png')
