import { render, screen } from '@testing-library/react'
import { LibraryBig } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { Page, PageTitle } from './Page'

/* Every page's name stands on its plate (plan/blueprints/page-layout.md, "The title plate"). */
describe('the title plate', () => {
  it('draws the name as the one h1, on a plate in its colour, with its icon and actions', () => {
    const { container } = render(
      <PageTitle title="Library" lead="Everything you added." icon={LibraryBig} hue="violet" actions={<button>Sort</button>} />,
    )
    expect(screen.getAllByRole('heading', { level: 1 }).map(h => h.textContent)).toEqual(['Library'])
    const plate = container.querySelector('header')!
    expect(plate.className).toContain('sx-page-head')
    expect(plate.className).toContain('sx-lib-hue-violet')
    expect(plate.querySelector('.sx-page-icon svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByText('Everything you added.').className).toBe('sx-page-lead')
    expect(screen.getByRole('button', { name: 'Sort' })).toBeTruthy()
  })

  it('is blue with no icon when a page names neither', () => {
    const { container } = render(<Page title="Somewhere">body</Page>)
    expect(container.querySelector('header')!.className).toContain('sx-lib-hue-blue')
    expect(container.querySelector('.sx-page-icon')).toBeNull()
  })
})
