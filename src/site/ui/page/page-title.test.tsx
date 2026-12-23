import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Page } from './Page'

it("a page's name is its one h1, on a plate in its colour", () => {
  const { container } = render(<Page title="What's New" hue="violet">body</Page>)
  expect(screen.getAllByRole('heading', { level: 1 }).map(h => h.textContent)).toEqual(["What's New"])
  expect(container.querySelector('header')!.className).toBe('sx-page-head sx-lib-hue-violet')
})
