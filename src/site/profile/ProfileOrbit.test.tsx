import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ProfileOrbitStage } from './ProfileOrbit'

const stage = (highlighted: ReadonlySet<string> | null) => (
  <ProfileOrbitStage
    ringsSize={290}
    stageW={390}
    stageH={198}
    centerY={76}
    avatarSize={116}
    avatar={null}
    categories={[{ categoryId: 'math', name: 'Math', lessons: 1 }]}
    isPhone
    highlightedCategoryIds={highlighted}
    pinnedCategoryId={null}
    activeTooltipCategoryId={null}
    paused
    onPlanetHover={vi.fn()}
    onPlanetFocus={vi.fn()}
    onPlanetToggle={vi.fn()}
  />
)

it('keeps a highlighted planet at its own depth: over Sema in front, under it behind (Sema shows it through)', () => {
  const view = render(stage(new Set(['math'])))
  const anchor = view.getByTestId('profile-planet-math').parentElement!
  expect(anchor.dataset.depth === 'back' ? '39' : '90').toBe(anchor.style.zIndex)
  view.unmount()
})

it('has nothing to grab: no ring handles, and a planet is a plain button', () => {
  const view = render(stage(null))
  expect(view.queryAllByTestId(/^profile-ring-/)).toHaveLength(0)
  expect(view.getByTestId('profile-planet-math').className).toBe('sx-orbit-planet-btn')
  view.unmount()
})
