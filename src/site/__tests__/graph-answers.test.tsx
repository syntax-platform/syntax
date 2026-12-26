import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { PageDoc } from '@syntax-platform/course'
import type { PageAnswer } from '../course/pageTypes'
import { DRAWINGS } from '../course/pages'

const page: PageDoc = {
  id: 'p', kind: 'choose-one',
  input: {
    prompt: 'Which graph is $y = x^2 - 4$?',
    choices: [
      { id: 'up', label: 'opens up, lowest at 0, 4', graph: 'x^2 + 4' },
      { id: 'across', label: 'opens up, lowest at 4, 0', graph: '(x - 4)^2' },
      { id: 'down', label: 'opens up, lowest at 0, minus 4', graph: 'x^2 - 4' },
      { id: 'over', label: 'opens down, highest at 0, 4', graph: '4 - x^2' },
    ],
    answer: 'down',
  },
}

function Page({ evaluation = 'unsubmitted', value = '' }: { evaluation?: PageAnswer['evaluation']; value?: string }) {
  const [answer, setAnswer] = useState<PageAnswer>({ value, evaluation })
  return <>{DRAWINGS['choose-one']!.draw(page, { answer, setAnswer, tried: evaluation === 'incorrect-retry' ? [value] : [] } as never)}</>
}
const tile = (id: string) => screen.getByTestId(`page-choice-${id}`)

describe('graphs to choose from', () => {
  it('draws each answer, and says in words how it looks', () => {
    render(<Page />)
    expect(screen.getAllByRole('radio')).toHaveLength(4)
    expect(screen.getByRole('radio', { name: 'opens up, lowest at 0, minus 4' })).toBe(tile('down'))
    for (const one of screen.getAllByRole('radio')) expect(one.querySelector('.sx-plot-curve, .sx-plot-line path')).not.toBeNull()
  })

  it('goes across and down with the arrows', () => {
    render(<Page />)
    tile('up').focus()
    fireEvent.keyDown(tile('up'), { key: 'ArrowRight' })
    expect(tile('across').getAttribute('aria-checked')).toBe('true')
    fireEvent.keyDown(tile('across'), { key: 'ArrowDown' })
    expect(tile('over').getAttribute('aria-checked')).toBe('true')
    expect(document.activeElement).toBe(tile('over'))
  })

  it('shows on a wrong one, and only there, where the right curve would be', () => {
    render(<Page evaluation="incorrect-retry" value="up" />)
    expect(tile('up').querySelector('.sx-plot-landed .sx-plot-dot')).not.toBeNull()
    expect(tile('up').textContent).toContain('(0, −4)')
    expect(document.querySelectorAll('.sx-plot-landed')).toHaveLength(1)
    expect(tile('up').getAttribute('aria-disabled')).toBe('true')
  })
})
