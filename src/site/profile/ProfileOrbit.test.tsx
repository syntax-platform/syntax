import { fireEvent, render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ProfileOrbitStage } from './ProfileOrbit'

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
