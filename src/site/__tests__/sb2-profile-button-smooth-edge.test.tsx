import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { createRef, type RefObject } from 'react'
import { DesktopBar, PROFILE_BUTTON_SEMA_SIZE } from '../frame/DesktopBar'
import { DEFAULT_SETTINGS_ORIGIN, parseSiteRoute } from '../frame/routeState'
import { LitRenderer, SMOOTH_RIM_CELLS, type HeadEdge } from '../sema/pixel/renderer'
import { makeSemaFrames } from './sema-renderer-frames'

/** A 2D context that records the vector calls a smooth edge makes on top of the pixel art. */
function recordingSink() {
  const calls: { op: string; mode?: string; x?: number; y?: number; width?: number }[] = []
  const context = {
    globalCompositeOperation: 'source-over',
    lineWidth: 1,
    lineJoin: 'miter',
    strokeStyle: '' as unknown,
    createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: () => { calls.push({ op: 'put' }) },
    clearRect: () => {},
    save: () => {},
    restore: () => {},
    beginPath: () => { calls.push({ op: 'begin' }) },
    moveTo: (x: number, y: number) => { calls.push({ op: 'move', x, y }) },
    quadraticCurveTo: (_cx: number, _cy: number, x: number, y: number) => { calls.push({ op: 'curve', x, y }) },
    closePath: () => { calls.push({ op: 'close' }) },
    fill: () => { calls.push({ op: 'fill', mode: context.globalCompositeOperation }) },
    stroke: () => { calls.push({ op: 'stroke', mode: context.globalCompositeOperation, width: context.lineWidth }) },
    createLinearGradient: () => ({ addColorStop: () => {} }),
  }
  const canvas = { width: 0, height: 0, style: { width: '', height: '', transform: '' }, getContext: () => context }
  return { canvas: canvas as unknown as HTMLCanvasElement, calls }
}

function drawFace(edge: HeadEdge, frameIndex: number) {
  const sinks = [recordingSink(), recordingSink(), recordingSink()] as const
  const renderer = new LitRenderer(sinks[0].canvas, sinks[1].canvas, sinks[2].canvas)
  const frame = makeSemaFrames(PROFILE_BUTTON_SEMA_SIZE, 'face')[frameIndex * 4]!
  renderer.draw(frame.rig, { ...frame.extras, edge }, frame.view)
  return sinks[2]
}

afterEach(cleanup)

describe('SB2 smooth head edge', () => {
  it('clips the pixel art to a smooth closed outline and strokes a thin rim', () => {
    const head = drawFace('smooth', 0)
    const ops = head.calls.map(c => c.op)
    expect(ops[0]).toBe('put')
    expect(ops).toContain('close')
    const fill = head.calls.find(c => c.op === 'fill')
    expect(fill?.mode).toBe('destination-in')
    const stroke = head.calls.find(c => c.op === 'stroke')
    expect(stroke?.mode).toBe('source-over')
    const cellPx = Math.round(makeSemaFrames(PROFILE_BUTTON_SEMA_SIZE, 'face')[0]!.view.px * 2)
    expect(stroke?.width).toBeCloseTo(cellPx * SMOOTH_RIM_CELLS)
  })

  it('keeps the outline inside the head canvas and made of many curves, not cell steps', () => {
    const head = drawFace('smooth', 0)
    const points = head.calls.filter(c => c.op === 'curve' || c.op === 'move')
    expect(points.length).toBeGreaterThan(100)
    for (const p of points) {
      expect(p.x).toBeGreaterThan(0)
      expect(p.y).toBeGreaterThan(0)
      expect(p.x).toBeLessThan(head.canvas.width)
      expect(p.y).toBeLessThan(head.canvas.height)
    }
  })

  it('draws no vector edge in the default pixel mode', () => {
    const head = drawFace('pixel', 0)
    expect(head.calls.some(c => c.op === 'fill' || c.op === 'stroke')).toBe(false)
  })

  it('falls back to the pixel outline while the body fades or has a notch', () => {
    const head = drawFace('smooth', 6)
    expect(head.calls.some(c => c.op === 'fill' || c.op === 'stroke')).toBe(false)
  })

  it('redraws when the outline changes even if the cells do not', () => {
    const sinks = [recordingSink(), recordingSink(), recordingSink()] as const
    const renderer = new LitRenderer(sinks[0].canvas, sinks[1].canvas, sinks[2].canvas)
    const frame = makeSemaFrames(PROFILE_BUTTON_SEMA_SIZE, 'face')[0]!
    renderer.draw(frame.rig, { ...frame.extras, edge: 'smooth' }, frame.view)
    const first = sinks[2].calls.filter(c => c.op === 'put').length
    renderer.draw(frame.rig, { ...frame.extras, edge: 'smooth' }, frame.view)
    expect(sinks[2].calls.filter(c => c.op === 'put').length).toBe(first)
    renderer.draw(frame.rig, { ...frame.extras, edge: 'pixel' }, frame.view)
    expect(sinks[2].calls.filter(c => c.op === 'put').length).toBe(first + 1)
  })
})

describe('SB2 profile button Sema', () => {
  it('shows the whole head at the size that fits the 40 px button with an even margin', () => {
    render(
      <DesktopBar
        route={parseSiteRoute('/')}
        settingsOrigin={DEFAULT_SETTINGS_ORIGIN}
        searchRef={createRef<HTMLInputElement>() as RefObject<HTMLInputElement | null>}
        searchValue=""
        onSearchChange={vi.fn()}
        onNavigate={vi.fn()}
        onTabScrollTop={vi.fn()}
        account={{ displayName: 'Ada Lovelace' }}
        channel="dev"
        logoTargetPath="/"
        menu={{ colorMode: 'light', onColorMode: vi.fn(), soundOn: false, onSound: vi.fn(), showSema: true, onShowSema: vi.fn() }}
      />,
    )
    const host = within(screen.getByTestId('profile-button')).getByTestId('profile-button-sema')
    const stage = host.querySelector('[data-sema-variant="face"]') as HTMLElement
    expect(stage).toBeTruthy()
    expect(PROFILE_BUTTON_SEMA_SIZE % 2).toBe(0)
    expect(stage.style.width).toBe(`${PROFILE_BUTTON_SEMA_SIZE}px`)
    expect(stage.style.height).toBe(`${PROFILE_BUTTON_SEMA_SIZE}px`)
  })
})
