import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { HoloCard } from '../pixelCards/HoloCard'

describe('Two-sided HoloCard component (AGREED.md R9)', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('renders a true unmirrored back face with three facts, earned date, class, teacher face, and Official seal', () => {
    const facts = [
      'Sine is the height of the point.',
      'Every special angle has an exact value.',
      'Sine repeats every 360 degrees.',
    ]
    const onClick = vi.fn()

    const { container } = render(
      <HoloCard
        scene="unit-circle"
        hue="blue"
        title="The Unit Circle"
        subject="Math"
        facts={facts}
        earnedDate="Earned Thursday 12 Dec"
        classLabel="Math"
        teacher={{ name: 'Teacher A', avatar: 'teacher-a' }}
        official={{ kind: 'school', schoolName: 'The Study Academy', schoolMark: 'SA' }}
        foil={false}
        dark={false}
        flipped={true}
        onClick={onClick}
      />,
    )

    const shell = container.querySelector('.hc-shell')!
    expect(shell.getAttribute('data-look')).toBe('earned')
    expect(shell.getAttribute('data-flipped')).toBe('true')

    const back = screen.getByTestId('holo-card-back')
    expect(back.getAttribute('aria-hidden')).toBeNull()
    expect(back.textContent).toContain('The Unit Circle')
    for (const fact of facts) {
      expect(back.textContent).toContain(fact)
    }
    expect(back.textContent).toContain('Earned Thursday 12 Dec')
    expect(back.textContent).toContain('Math · Teacher A')
    expect(back.querySelector('svg[role="img"][aria-label="Teacher A"]')).toBeTruthy()
    expect(back.querySelector('svg.sx-official-seal')).toBeTruthy()

    // No serial numbers, rarity tiers, or scores
    expect(container.textContent).not.toMatch(/\d+\s*\/\s*12/)
    expect(container.textContent).not.toContain('Foil Rare')
    expect(container.textContent).not.toContain('Secret Gold')

    fireEvent.click(shell)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('has two looks only, Earned and Foil', () => {
    const card = (foil: boolean) => (
      <HoloCard scene="unit-circle" hue="blue" title="The Unit Circle" subject="Math" facts={[]} foil={foil} official={{ kind: 'syntax' }} dark={foil} />
    )
    const { container, rerender } = render(card(false))
    expect(container.querySelector('.hc-shell')?.getAttribute('data-look')).toBe('earned')
    expect(container.querySelector('.hc-foot-tier')?.textContent).toBe('Earned')
    rerender(card(true))
    expect(container.querySelector('.hc-shell')?.getAttribute('data-look')).toBe('foil')
    expect(container.querySelector('.hc-foot-tier')?.textContent).toBe('Foil')
  })

  it('omits the facts list cleanly when a lesson has no facts', () => {
    render(
      <HoloCard
        scene="orbits-and-gravity"
        hue="indigo"
        title="Orbits and Gravity"
        subject="Science"
        facts={[]}
        earnedDate="Earned 14 Dec"
        official={{ kind: 'syntax' }}
        dark={false}
        flipped={true}
      />,
    )

    const back = screen.getByTestId('holo-card-back')
    expect(back.querySelector('.hc-back-facts')).toBeNull()
    expect(back.textContent).not.toContain('No facts')
    expect(back.textContent).toContain('Earned 14 Dec')
  })

  it('says what the lesson teaches on the front when its scene has no skills of its own', () => {
    const { container } = render(
      <HoloCard scene="building-blocks" hue="teal" title="My Lesson" subject="Other" facts={['Leaves turn toward light.']} dark={false} />,
    )
    expect(container.querySelector('.hc-concepts')?.textContent).toBe('Leaves turn toward light.')
  })
})
