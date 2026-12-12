import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ProfileOrbitStage } from './ProfileOrbit'
import { fitScale, ringScale } from './orbitPose'

describe('ring size while dragging and coasting', () => {
  it('keeps the grabbed size up to the canvas edge, including a grab during recovery', () => {
    const start = ringScale(0.6, 1, undefined, 0)
    expect(start).toBe(fitScale(0.6, 1))
    expect(ringScale(1, 1, start, 0)).toBe(start)
    const capped = ringScale(2, 1, start, 0)
    expect(capped).toBe(0.5)
    const recovering = ringScale(0.6, 1, capped, 0.1)
    expect(recovering).toBeGreaterThan(capped)
    expect(recovering).toBeLessThan(start)
    expect(ringScale(0, 1, recovering, 0)).toBe(recovering)
  })

  it('eases back in elapsed time regardless of frame rate', () => {
    let shown = 0.5
    for (let i = 0; i < 18; i++) shown = ringScale(0.6, 1, shown, 1 / 60)
    expect(shown).toBeCloseTo(ringScale(0.6, 1, 0.5, 0.3), 8)
    expect(shown).toBeCloseTo(fitScale(0.6, 1), 1)
  })
})

it('turns a paused ring with the keyboard without waiting for a clock tick', () => {
  const view = render(
    <ProfileOrbitStage
      ringsSize={290}
      stageW={390}
      stageH={198}
      centerY={76}
      avatarSize={116}
      avatar={null}
      categories={[{ categoryId: 'math', name: 'Math', lessons: 1 }]}
      isPhone
      highlightedCategoryIds={null}
      pinnedCategoryId={null}
      activeTooltipCategoryId={null}
      paused
      onPlanetHover={vi.fn()}
      onPlanetFocus={vi.fn()}
      onPlanetToggle={vi.fn()}
    />,
  )
  const anchor = view.getByTestId('profile-planet-math').parentElement!
  const before = anchor.style.transform
  fireEvent.keyDown(view.getByTestId('profile-ring-inner'), { key: 'ArrowRight' })
  expect(anchor.style.transform).not.toBe(before)
  view.unmount()
})
