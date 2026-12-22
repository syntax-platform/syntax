import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { DesignedGraph } from '../lesson/DesignedGraph'

const says = () => document.querySelector('.sx-plot-caption')!.textContent
const press = (key: string) => fireEvent.keyDown(screen.getByRole('slider'), { key })

describe('the designed graphs', () => {
  afterEach(cleanup)

  it.each([
    ['cm-1', '4 along the line', 'ArrowRight', '4.5 along the line'],
    ['cm-2', '10 in 2, average speed 5', 'ArrowUp', '12 in 2, average speed 6'],
    ['cm-3', 'Rises 4 for the same step across', 'ArrowDown', 'Rises 3 for the same step across'],
    ['cm-4', 'The peak is at 4', 'ArrowRight', 'The peak is at 5'],
    ['cm-5', 'Area 8, the distance', 'ArrowRight', 'Area 10, the distance'],
    ['cm-6', 'The speed goes from 1 to 4', 'ArrowUp', 'The speed goes from 1 to 5'],
    ['cm-7', 'The path bends 3 high', 'ArrowDown', 'The path bends 2 high'],
    ['cm-8', 'One trip, 4 along the path', 'ArrowLeft', 'One trip, 3 along the path'],
  ] as const)('%s follows its point', (id, before, key, after) => {
    render(<DesignedGraph id={id} />)
    expect(says()).toBe(before)
    press(key)
    expect(says()).toBe(after)
  })
})
