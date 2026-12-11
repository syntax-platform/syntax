import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DevSemaPage } from '../pages/DevSemaPage'
import { BotEngine, RAYON_BOULE, resolveExpression, resolveShapeRadii } from '../sema/bloub'
import { MIN_SEMA_SIZE, PixelSema, chooseArtPixelSize } from '../sema/pixel/PixelSema'
import { LitRenderer } from '../sema/pixel/renderer'
import { makeSemaCanvasSink, makeSemaFrames } from './sema-renderer-frames'

describe('Restored PixelSema minimum size and face avatar', () => {
  it('clamps sizes below 24 px to the minimum and supports the face variant', () => {
    expect(MIN_SEMA_SIZE).toBe(24)

    const { container, rerender } = render(
      <PixelSema size={12} expression="angry" animationPaused={true} decorative={true} />,
    )
    const host = container.querySelector('.sx-pixel-sema') as HTMLElement
    expect(host).not.toBeNull()
    expect(host.dataset.semaSize).toBe('24')
    expect(host.dataset.semaVariant).toBe('full')

    rerender(
      <PixelSema
        variant="face"
        size={42}
        expression="happy"
        interactive={true}
        animationPaused={true}
      />,
    )
    const faceHost = container.querySelector('.sx-pixel-sema') as HTMLElement
    expect(faceHost.classList.contains('sx-pixel-sema-face')).toBe(true)
    expect(faceHost.dataset.semaVariant).toBe('face')
    expect(faceHost.dataset.semaSize).toBe('42')
  })

  it('keeps the #103 art pixel sizes (2 px minimum) and sizes canvas backing stores to devicePixelRatio', () => {
    expect(chooseArtPixelSize(24)).toBe(2)
    expect(chooseArtPixelSize(113)).toBe(2)
    expect(chooseArtPixelSize(144)).toBe(3)
    expect(chooseArtPixelSize(215)).toBe(4)
    expect(chooseArtPixelSize(260)).toBe(5)

    const sinks = [makeSemaCanvasSink(), makeSemaCanvasSink(), makeSemaCanvasSink()] as const
    const renderer = new LitRenderer(sinks[0].canvas, sinks[1].canvas, sinks[2].canvas)
    const sample = makeSemaFrames(64, 'full')[0]!
    renderer.draw(sample.rig, sample.extras, { ...sample.view, dpr: 2 })
    const headCanvas = sinks[2].canvas
    const cssW = parseFloat(headCanvas.style.width)
    const cssH = parseFloat(headCanvas.style.height)
    expect(headCanvas.width).toBe(Math.round(cssW * 2))
    expect(headCanvas.height).toBe(Math.round(cssH * 2))
  })

  it('centers and levels both eyes on the face avatar look regardless of shape', () => {
    const engine = new BotEngine(RAYON_BOULE)
    engine.setState('idle', 0)
    engine.setExpression(resolveExpression('neutral'), 0)
    engine.setShape(resolveShapeRadii('jenson'), 0)
    engine.setLook({ yaw: 0, pitch: 0, mix: 1, spin: 0, wander: 0, levelRoll: 1 }, 0)
    const frame = engine.sample(1.0)
    expect(frame.eyes).toHaveLength(2)
    const nums = (m: string) => (m.match(/-?\d*\.?\d+/g) ?? []).map(Number)
    const left = nums(frame.eyes[0]!.matrix)
    const right = nums(frame.eyes[1]!.matrix)
    // Both eyes sit symmetrically around x = 0 and level in y.
    expect(Math.abs(left[4]! + right[4]!)).toBeLessThan(1.5)
    expect(Math.abs(left[5]! - right[5]!)).toBeLessThan(1.5)
  })
})

describe('DevSemaPage bench', () => {
  it('renders stage, controls, face avatar row, and grid view', () => {
    const { getByTestId, queryByTestId } = render(<DevSemaPage />)
    expect(getByTestId('page-dev-sema')).toBeTruthy()
    expect(getByTestId('dev-sema-stage')).toBeTruthy()
    expect(getByTestId('dev-sema-mood-angry')).toBeTruthy()

    const gridBtn = getByTestId('dev-sema-view').querySelector('[data-choice="grid"]') as HTMLElement
    fireEvent.click(gridBtn)
    expect(getByTestId('bench-grid-island')).toBeTruthy()
    expect(queryByTestId('dev-sema-stage')).toBeNull()
  })

  it('compares every shape by size or expression', () => {
    const draw = vi.spyOn(LitRenderer.prototype, 'draw').mockImplementation(() => {})
    try {
      const { getByTestId, getByLabelText, getByRole } = render(<DevSemaPage />)
      fireEvent.click(getByRole('button', { name: 'Gallery' }))
      fireEvent.change(getByLabelText('Expression'), { target: { value: 'happy' } })
      const capsule = getByRole('rowheader', { name: 'Capsule' }).closest('tr')!
      expect(capsule.querySelector('[data-sema-size="24"]')?.getAttribute('data-sema-expression')).toBe('happy')

      fireEvent.click(getByRole('button', { name: 'Expressions by shape' }))
      fireEvent.change(getByLabelText('Size'), { target: { value: '1' } })
      expect(getByTestId('dev-sema-gallery-table').querySelector('[data-sema-size="42"][data-sema-variant="face"]')).not.toBeNull()
    } finally {
      draw.mockRestore()
    }
  })
})
