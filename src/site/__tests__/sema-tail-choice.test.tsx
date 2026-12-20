// The tail chosen in Settings takes effect everywhere Sema is drawn (owner, 2026-12-08: "changing the tail does not work").
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { BotEngine, RAYON_BOULE, SEMA_TAILS, resolveExpression, resolveShapeRadii, resolveTailProfile, type SemaTailName } from '../sema/bloub'
import { Tail } from '../sema/pixel/tail'
import { probeRenderer, viewFor } from './sema-face-check'
import { SEMA_ON } from '../semaSwitch'

const seen: { shape?: string; tail?: string; expression?: string; variant?: string }[] = []
vi.mock('../sema/pixel/PixelSema', async importOriginal => {
  const real = await importOriginal<typeof import('../sema/pixel/PixelSema')>()
  return { ...real, PixelSema: (props: { shape?: string; tail?: string; expression?: string; variant?: string }) => { seen.push({ shape: props.shape, tail: props.tail, expression: props.expression, variant: props.variant }); return null } }
})

afterEach(() => { cleanup(); seen.length = 0 })

function tailPicture(name: SemaTailName, frames = 30, switchTo?: SemaTailName) {
  const engine = new BotEngine(RAYON_BOULE)
  engine.setState('idle', 0)
  engine.setExpression(resolveExpression('neutral'), 0)
  engine.setShape(resolveShapeRadii('classic'), 0)
  engine.setTail(resolveTailProfile(name), 0)
  const p = probeRenderer(), view = viewFor(168, 'full'), pictures: string[] = []
  for (let i = 0; i < frames; i++) {
    const clock = 1 + i / 60
    if (switchTo && i === 5) engine.setTail(resolveTailProfile(switchTo), clock)
    p.renderer.draw({
      f: engine.sample(clock), clock, dt: 1 / 60, headX: 0, headY: 0, angle: 0, stretch: 1, pokeX: 1, pokeY: 1, expr: 'neutral', dragging: false, reacting: false, speak: 0,
      tail: { t: clock, yaw: 0, pitch: 0, roll: 0, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1, alpha: 1 },
    }, { skin: 'blueberry', face: null, lid: 0, flick: 0, grab: { x: 0, y: 0 }, dark: false }, view)
    const t = p.tail()!
    pictures.push(`${t.w}x${t.h}:` + t.cells.map(c => c ? 1 : 0).join(''))
  }
  return pictures
}

describe('the tail choice', () => {
  it('draws a different comma for every tail in Settings', () => {
    const last = new Map(SEMA_TAILS.map(t => [t.id, tailPicture(t.id).at(-1)!]))
    for (const [id, pic] of last) expect(pic.split(':')[1]!.includes('1'), id).toBe(true)
    expect(new Set(last.values()).size).toBe(SEMA_TAILS.length)
  })

  it('keeps the default tail exactly the drawn comma chosen at rest', () => {
    const plain = new Tail(), chosen = new Tail()
    chosen.shape('jenson', 'jenson', 1)
    const pose = { t: 1, yaw: 4, pitch: -3, roll: 2, rot: 0, x: 0, y: 0, sx: 1, sy: 1, scale: 1 }
    plain.push(pose); chosen.push(pose)
    expect(chosen.balls(0, { x: 0, y: 0 })).toEqual(plain.balls(0, { x: 0, y: 0 }))
  })

  it('melts from one tail to the next instead of jumping', () => {
    const pics = tailPicture('jenson', 40, 'didot')
    const changed = pics.slice(6).filter((p, i) => p !== pics[5 + i]).length
    expect(changed).toBeGreaterThan(3)
  })

  it.skipIf(!SEMA_ON)('reaches every Sema that is not given its own look, Home included', async () => {
    const { Sema } = await import('../sema/Sema')
    const { SemaLookProvider } = await import('../sema/semaLook')
    const { HomeSema } = await import('../home/HomeSema')
    render(
      <SemaLookProvider shape="hexagon" tail="didot" expression="proud">
        <Sema variant="face" size={42} />
        <HomeSema />
        <Sema shape="cloud" tail="bembo" expression="sleepy" size={88} />
      </SemaLookProvider>,
    )
    expect(seen[0]).toMatchObject({ shape: 'hexagon', tail: 'didot', expression: 'proud', variant: 'face' })
    // Home wears the learner's whole look, not a shape of its own.
    expect(seen.some(s => s.variant !== 'face' && s.shape === 'hexagon' && s.tail === 'didot' && s.expression === 'proud')).toBe(true)
    // A place that gives its own keeps it.
    expect(seen.some(s => s.shape === 'cloud' && s.tail === 'bembo' && s.expression === 'sleepy')).toBe(true)
  })
})
