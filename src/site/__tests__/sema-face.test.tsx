import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BotEngine,
  DEMI_VIEWBOX,
  RAYON_BOULE,
  resolveExpression,
  resolveShapeRadii,
  resolveTailProfile,
} from '../sema/bloub'
import { LookController, quantizeWithHysteresis } from '../sema/pixel/face'
import { PixelSema } from '../sema/pixel/PixelSema'
import { LitRenderer, type RigFrame } from '../sema/pixel/renderer'
import {
  CORE_MOODS,
  SEMA_STRETCH_PRESET_LIST,
  SEMA_TIERS,
  resolveArtPixelSize,
  selectSemaTier,
  type CoreMood,
  type SemaVariant,
} from '../sema/pixel/tiers'
import { DevSemaPage } from '../pages/DevSemaPage'

const R = RAYON_BOULE
const VB = DEMI_VIEWBOX
const TAIL_VB_TOP = -130
const TAIL_VB_HEIGHT = 456

function createOffscreenRenderer() {
  const c1 = document.createElement('canvas')
  const c2 = document.createElement('canvas')
  const c3 = document.createElement('canvas')
  return new LitRenderer(c1, c2, c3)
}

function buildView(size: number, variant: SemaVariant) {
  const isFace = variant === 'face'
  const stageHeight = isFace ? size : Math.round(size * 1.28)
  const faceInnerSize = Math.max(16, size - 4)
  const scale = isFace ? (faceInnerSize * 0.43) / R : stageHeight / TAIL_VB_HEIGHT
  const ox = isFace ? size * 0.5 : VB * scale
  const oy = isFace ? size * 0.5 : -TAIL_VB_TOP * scale
  const px = resolveArtPixelSize(size, variant)
  return { ox, oy, scale, px, dpr: 1, left: 0, top: 0 }
}

function renderOffscreenFrame(opts: {
  size: number
  variant?: SemaVariant
  mood: CoreMood
  presetId: (typeof SEMA_STRETCH_PRESET_LIST)[number]['id']
  lookX?: number
  lookY?: number
  skin?: string
  dark?: boolean
}) {
  const variant = opts.variant ?? 'full'
  const tier = selectSemaTier(opts.size)
  const preset = SEMA_STRETCH_PRESET_LIST.find(p => p.id === opts.presetId)!
  const engine = new BotEngine(R)
  engine.setState('idle', 0)
  engine.setExpression(resolveExpression(opts.mood), 0)
  engine.setShape(resolveShapeRadii('classic'), 0)
  engine.setTail(resolveTailProfile('original'), 0)
  engine.setLook(null, 0)
  const f = engine.sample(0.6)

  const renderer = createOffscreenRenderer()
  for (let i = 0; i < 20; i++) {
    renderer.face.step(opts.mood, 0.04, { x: 0, y: 0, amount: 0 }, preset.pokeY, 0, 0.25)
  }

  const rig: RigFrame = {
    f,
    clock: 0.6,
    dt: 1 / 30,
    headX: preset.headX,
    headY: preset.headY,
    angle: preset.angle,
    stretch: preset.stretch,
    pokeX: preset.pokeX,
    pokeY: preset.pokeY,
    expr: opts.mood,
    dragging: false,
    reacting: false,
    speak: 0,
    tail: {
      t: 0.6,
      yaw: 0,
      pitch: 0,
      roll: 0,
      rot: 0,
      x: 0,
      y: 0,
      sx: 1,
      sy: 1,
      scale: 1,
      alpha: variant === 'face' ? 0 : 1,
    },
  }

  return renderer.renderHeadArt(
    rig,
    {
      skin: opts.skin ?? 'blueberry',
      face: null,
      lid: 0,
      flick: 0,
      grab: { x: 0, y: 0 },
      dark: opts.dark ?? false,
      tier,
      variant,
      lookX: opts.lookX ?? 0,
      lookY: opts.lookY ?? 0,
    },
    buildView(opts.size, variant),
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Sema per-tier face stamps and pixel-grid invariants', () => {
  it('maintains >= 1 art pixel brow-eye gap and keeps the face inside the head for every tier, mood, and stretch preset', () => {
    for (const tier of SEMA_TIERS) {
      for (const mood of CORE_MOODS) {
        for (const preset of SEMA_STRETCH_PRESET_LIST) {
          const result = renderOffscreenFrame({
            size: tier.nominalSize,
            mood,
            presetId: preset.id,
          })
          const face = result.face
          expect(face, `tier=${tier.id} mood=${mood} preset=${preset.id}`).not.toBeNull()
          if (!face) continue

          // Eyes are always present and never vanish into brows.
          expect(
            face.eyePixels.length,
            `eyes present: tier=${tier.id} mood=${mood} preset=${preset.id}`,
          ).toBeGreaterThan(0)

          // Every brow pixel must be strictly at least 2 rows above every eye pixel
          // (guaranteeing at least 1 full empty art pixel row between brow and eye).
          if (face.browPixels.length > 0) {
            const maxBrowY = Math.max(...face.browPixels.map(p => p.y))
            const minEyeY = Math.min(...face.eyePixels.map(p => p.y))
            expect(
              minEyeY - maxBrowY,
              `brow-eye gap: tier=${tier.id} mood=${mood} preset=${preset.id} maxBrowY=${maxBrowY} minEyeY=${minEyeY}`,
            ).toBeGreaterThanOrEqual(2)
          }

          // Every face pixel (brow, eye, mouth) must stay strictly inside safeBody
          // (at least 1 art pixel inside the head outline) and be painted on art.
          const allFacePixels = [...face.browPixels, ...face.eyePixels, ...face.mouthPixels]
          for (const px of allFacePixels) {
            const idx = px.y * result.art.w + px.x
            expect(
              result.safeBody[idx],
              `face inside safeBody: tier=${tier.id} mood=${mood} preset=${preset.id} at (${px.x},${px.y})`,
            ).toBe(1)
            expect(
              result.art.cells[idx],
              `face pixel painted: tier=${tier.id} mood=${mood} preset=${preset.id} at (${px.x},${px.y})`,
            ).not.toBeNull()
          }
        }
      }
    }
  })

  it('uses dedicated squashed face stamps on extreme squash instead of squeezing features', () => {
    for (const tier of SEMA_TIERS) {
      const result = renderOffscreenFrame({
        size: tier.nominalSize,
        mood: 'angry',
        presetId: 'extreme',
      })
      expect(result.face?.squashed).toBe('extreme')
      expect(result.face?.browPixels.length).toBe(0)
      expect(result.face?.eyePixels.length).toBeGreaterThan(0)
    }
  })

  it('keeps the face inside the head across all extreme look directions and face avatar sizes', () => {
    const extremeLooks: [number, number][] = [
      [-5, 0],
      [5, 0],
      [0, -5],
      [0, 5],
      [-5, -5],
      [5, 5],
    ]
    for (const tier of SEMA_TIERS) {
      for (const [lx, ly] of extremeLooks) {
        const result = renderOffscreenFrame({
          size: tier.nominalSize,
          mood: 'angry',
          presetId: 'rest',
          lookX: lx,
          lookY: ly,
        })
        const face = result.face!
        expect(face.lookX).toBeGreaterThanOrEqual(tier.lookRangeX[0])
        expect(face.lookX).toBeLessThanOrEqual(tier.lookRangeX[1])
        expect(face.lookY).toBeGreaterThanOrEqual(tier.lookRangeY[0])
        expect(face.lookY).toBeLessThanOrEqual(tier.lookRangeY[1])
        for (const px of [...face.browPixels, ...face.eyePixels, ...face.mouthPixels]) {
          expect(result.safeBody[px.y * result.art.w + px.x]).toBe(1)
        }
      }
    }

    for (const faceSize of [42, 96, 120, 144] as const) {
      for (const mood of ['neutral', 'happy', 'angry', 'sad'] as const) {
        const result = renderOffscreenFrame({
          size: faceSize,
          variant: 'face',
          mood,
          presetId: 'rest',
        })
        const face = result.face!
        expect(face.eyePixels.length).toBeGreaterThan(0)
        for (const px of [...face.browPixels, ...face.eyePixels, ...face.mouthPixels]) {
          expect(result.safeBody[px.y * result.art.w + px.x]).toBe(1)
        }
      }
    }
  })

  it('bounds look offsets per tier, applies hysteresis without flicker, and respects reduced motion', () => {
    // Hysteresis: hovering near 0.5 boundary must not oscillate between 0 and 1.
    let step = 0
    step = quantizeWithHysteresis(0.55, step, -3, 3, 0.22)
    expect(step).toBe(0)
    step = quantizeWithHysteresis(0.75, step, -3, 3, 0.22)
    expect(step).toBe(1)
    step = quantizeWithHysteresis(0.45, step, -3, 3, 0.22)
    expect(step).toBe(1)
    step = quantizeWithHysteresis(0.25, step, -3, 3, 0.22)
    expect(step).toBe(0)

    for (const tier of SEMA_TIERS) {
      const ctrl = new LookController()
      const rightDown = ctrl.snap(1, 1, tier, false)
      expect(rightDown.lookX).toBe(tier.lookRangeX[1])
      expect(rightDown.lookY).toBe(tier.lookRangeY[1])
      expect(Math.abs(rightDown.tiltX)).toBe(tier.headTiltPx)

      const leftUp = ctrl.snap(-1, -1, tier, false)
      expect(leftUp.lookX).toBe(tier.lookRangeX[0])
      expect(leftUp.lookY).toBe(tier.lookRangeY[0])

      // Reduced motion: eyes still look (information), no head tilt, no overshoot.
      const reducedCtrl = new LookController()
      let prevX = 0
      for (let i = 0; i < 30; i++) {
        const res = reducedCtrl.step(1, -1, 1 / 60, tier, true)
        expect(res.tiltX).toBe(0)
        expect(res.tiltY).toBe(0)
        expect(res.lookX).toBeGreaterThanOrEqual(prevX)
        expect(res.lookX).toBeLessThanOrEqual(tier.lookRangeX[1])
        prevX = res.lookX
      }
      expect(prevX).toBe(tier.lookRangeX[1])
    }
  })
})

describe('Sema attention cursor-following listener lifecycle', () => {
  it('adds one passive window pointermove listener on attention and removes it after 8s idle, outside click, or unmount', () => {
    vi.useFakeTimers()
    const addSpy = vi.spyOn(window, 'addEventListener')
    const removeSpy = vi.spyOn(window, 'removeEventListener')

    const countPointerMoveAdds = () =>
      addSpy.mock.calls.filter(call => call[0] === 'pointermove').length
    const countPointerMoveRemoves = () =>
      removeSpy.mock.calls.filter(call => call[0] === 'pointermove').length

    const { container, unmount } = render(
      <PixelSema size={96} interactive={true} animationPaused={true} />,
    )
    const host = container.querySelector('.sx-pixel-sema') as HTMLElement
    expect(host.dataset.semaAttention).toBe('false')
    expect(countPointerMoveAdds()).toBe(0)

    // Tap/click Sema to enter attention mode.
    fireEvent.click(host)
    expect(host.dataset.semaAttention).toBe('true')
    expect(countPointerMoveAdds()).toBe(1)
    const addCall = addSpy.mock.calls.find(call => call[0] === 'pointermove')
    expect(addCall?.[2]).toEqual({ passive: true })

    // After 8s of no pointer movement, attention ends and listener is removed.
    act(() => {
      vi.advanceTimersByTime(8100)
    })
    expect(host.dataset.semaAttention).toBe('false')
    expect(countPointerMoveRemoves()).toBe(1)

    // Re-enter attention and click elsewhere -> listener removed immediately.
    fireEvent.click(host)
    expect(host.dataset.semaAttention).toBe('true')
    expect(countPointerMoveAdds()).toBe(2)

    fireEvent.pointerDown(document.body)
    expect(host.dataset.semaAttention).toBe('false')
    expect(countPointerMoveRemoves()).toBe(2)

    // Controlled attention prop + unmount cleanup.
    fireEvent.click(host)
    expect(countPointerMoveAdds()).toBe(3)
    unmount()
    expect(countPointerMoveRemoves()).toBe(3)
  })

  it('keeps the stretch >< squint symmetric and stable across pull, hold, and release', () => {
    const renderer = createOffscreenRenderer()
    const engine = new BotEngine(R)
    engine.setState('idle', 0)
    engine.setExpression(resolveExpression('angry'), 0)
    engine.setShape(resolveShapeRadii('classic'), 0)
    engine.setTail(resolveTailProfile('original'), 0)
    const view = buildView(88, 'full')
    const tier = selectSemaTier(88)

    // Pull diagonally so 3D yaw creates asymmetric BotEngine eye heights;
    // the stamped pixel eyes must stay symmetric and enter >< cleanly.
    const stretches = [1.04, 1.1, 1.16, 1.2, 1.22, 1.22, 1.22, 1.15, 1.11, 1.04]
    const modes: (false | 'tight' | 'extreme')[] = []
    for (let i = 0; i < stretches.length; i++) {
      const stretch = stretches[i]!
      const dragging = i < 8
      engine.setLook({ yaw: 28, pitch: -20, mix: 0.95, spin: 0, wander: 0 }, i * 0.033)
      const f = engine.sample(0.6 + i * 0.033)
      const rig: RigFrame = {
        f,
        clock: 0.6 + i * 0.033,
        dt: 1 / 30,
        headX: dragging ? 20 : 0,
        headY: dragging ? -30 : 0,
        angle: -Math.PI / 3,
        stretch,
        pokeX: 1,
        pokeY: 1,
        expr: 'angry',
        dragging,
        reacting: false,
        speak: 0,
        tail: { t: 0.6 + i * 0.033, yaw: 20, pitch: -15, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: 1 },
      }
      const res = renderer.renderHeadArt(
        rig,
        { skin: 'blueberry', face: null, lid: 0, flick: 0, grab: { x: 0, y: 0 }, dark: false, tier, variant: 'full', lookX: 1, lookY: -1 },
        view,
      )
      modes.push(res.face?.squashed ?? false)
      // Verify eye pixel count is even (left and right eyes match symmetrically).
      expect((res.face?.eyePixels.length ?? 0) % 2).toBe(0)
    }
    // Enters extreme >< at 1.16, holds through 1.22 and 1.15 (hysteresis), exits cleanly on release.
    expect(modes[2]).toBe('extreme')
    expect(modes[3]).toBe('extreme')
    expect(modes[4]).toBe('extreme')
    expect(modes[5]).toBe('extreme')
    expect(modes[6]).toBe('extreme')
    expect(modes[7]).toBe('extreme')
    expect(modes[8]).toBe(false)
    expect(modes[9]).toBe(false)
  })
})

describe('DevSemaPage bench', () => {
  it('renders stage, controls, face avatar sizes, and grid view cleanly', () => {
    const { getByTestId, queryByTestId } = render(<DevSemaPage />)
    expect(getByTestId('page-dev-sema')).toBeTruthy()
    expect(getByTestId('bench-stage-island')).toBeTruthy()
    expect(getByTestId('bench-face-42')).toBeTruthy()
    expect(getByTestId('bench-face-96')).toBeTruthy()
    expect(getByTestId('bench-face-120')).toBeTruthy()
    expect(getByTestId('bench-face-144')).toBeTruthy()

    // Switch to Grid view and verify every tier x mood matrix renders.
    const gridBtn = getByTestId('bench-view-switch').querySelector('[data-choice="grid"]') as HTMLElement
    fireEvent.click(gridBtn)
    expect(getByTestId('bench-grid-island')).toBeTruthy()
    expect(queryByTestId('bench-stage-island')).toBeNull()
    expect(getByTestId('dev-sema-mood-angry')).toBeTruthy()
  })
})
