import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Ruler } from './Ruler'

const numbers = (line: React.ReactElement) => {
  const { container } = render(line)
  return [...container.querySelectorAll<HTMLElement>('.sx-ruler-numbers span')]
}
const onPhone = (spans: HTMLElement[]) => spans.filter(span => !span.dataset.not?.includes('narrow')).map(span => span.textContent)

describe('The line with numbers', () => {
  afterEach(cleanup)

  it('writes the number something stands at, and its neighbours give way', () => {
    const still = numbers(<Ruler low={0} high={20} step={1} />)
    expect(onPhone(still)).toEqual(['0', '5', '10', '15', '20'])
    cleanup()
    const held = numbers(<Ruler low={0} high={20} step={1} now={9} />)
    expect(onPhone(held)).toEqual(['0', '5', '9', '15', '20'])
    expect(held.filter(span => span.dataset.now).map(span => span.textContent)).toEqual(['9'])
  })

  it('counts in even steps, and a named place says its own number', () => {
    const line = <Ruler low={-8} high={6} step={1} places={[{ at: -7, name: 'Diver' }, { at: 3, end: true }]} />
    expect(onPhone(numbers(line))).toEqual(['−8', '−6', '−4', '−2', '0', '2', '4', '6'])
    expect([...document.querySelectorAll('.sx-ruler-names span')].map(span => span.textContent)).toEqual(['Diver −7', '3'])
  })

  it('writes it between two ticks too, and hangs what it is given below', () => {
    const { container } = render(<Ruler low={0} high={5} step={1} now={2.5} under={<b>hold</b>} />)
    expect(container.querySelector('[data-now]')!.textContent).toBe('2.5')
    expect(container.querySelectorAll('.sx-ruler-line i')).toHaveLength(6)
    expect(container.querySelector('.sx-ruler-under')!.textContent).toBe('hold')
  })
})
