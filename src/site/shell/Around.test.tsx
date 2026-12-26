import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { Around } from './Around'

vi.mock('../ui/ready', async load => ({ ...await load<object>(), STAYS_LAID_OUT: true }))
afterEach(cleanup)

const runs = vi.fn()
function Bar({ name = 'Library' }) {
  useEffect(() => {
    runs('starts')
    return () => runs('stops')
  }, [])
  return <header data-testid="bar">{name}</header>
}

describe('What stands round a page', () => {
  it('sleeps behind a lesson with its layout kept, whatever changes in it meanwhile, and stops what it runs', async () => {
    const { rerender } = render(<Around asleep={false} at="/library"><Bar /></Around>)
    const bar = screen.getByTestId('bar')
    rerender(<Around asleep at="/library"><Bar /></Around>)
    expect(runs.mock.calls.flat()).toEqual(['starts', 'stops'])
    expect(bar.parentElement!.hasAttribute('data-asleep')).toBe(true)
    for (const name of ['Library', 'Ada', 'Grace']) {
      rerender(<Around asleep at="/library"><Bar name={name} /></Around>)
      await waitFor(() => expect(bar.textContent).toBe(name))
      await waitFor(() => expect(bar.style.display).toBe(''))
    }
    rerender(<Around asleep={false} at="/library"><Bar name="Grace" /></Around>)
    expect(screen.getByTestId('bar')).toBe(bar)
    expect(bar.style.display).toBe('')
    expect(bar.parentElement!.hasAttribute('data-asleep')).toBe(false)
  })

  it('has nothing seen to move when it wakes for another place, and leaves alone what moves when it wakes where it was', () => {
    class Move { cancel = vi.fn() }
    vi.stubGlobal('CSSTransition', Move)
    const { rerender } = render(<Around asleep={false} at="/library"><Bar /></Around>)
    const root = screen.getByTestId('bar').parentElement!
    const move = new Move()
    root.getAnimations = () => [move as unknown as Animation]
    rerender(<Around asleep at="/library"><Bar /></Around>)
    rerender(<Around asleep={false} at="/library"><Bar /></Around>)
    expect(move.cancel).not.toHaveBeenCalled()
    rerender(<Around asleep at="/library"><Bar /></Around>)
    rerender(<Around asleep={false} at="/community"><Bar /></Around>)
    expect(move.cancel).toHaveBeenCalledOnce()
    rerender(<Around asleep={false} at="/profile"><Bar /></Around>)
    expect(move.cancel).toHaveBeenCalledOnce()
  })
})
