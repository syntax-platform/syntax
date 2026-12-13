import type { ReactNode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { LazyMotion, domAnimation } from 'framer-motion'
import { describe, expect, it, vi } from 'vitest'
import { PressFace, PressName } from '../ui/key'

const show = (link: ReactNode) => render(<LazyMotion features={domAnimation} strict>{link}</LazyMotion>)
const face = () => screen.getByRole('link').querySelector<HTMLElement>('.sx-press-face')!
const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 60)))

describe('PressFace: a link that is a raised key', () => {
  it('moves only its face, and lies flat again once the pointer has gone', async () => {
    show(<PressFace href="#/course/one" className="tile">One</PressFace>)
    const link = screen.getByRole('link', { name: 'One' })
    expect(link.className).toBe('sx-press tile')
    fireEvent.pointerDown(link, { button: 0 })
    await settle()
    expect(face().style.transform).toMatch(/translateY/)
    expect(link.style.transform).toBe('')
    fireEvent.pointerUp(link)
    await act(() => new Promise(resolve => setTimeout(resolve, 500)))
    expect(face().style.transform).toBe('none')
  })

  it('says its name once: the copy that glints is only for the eye', () => {
    show(<PressFace href="#/course/one"><PressName>Orbits</PressName></PressFace>)
    expect(screen.getByRole('link', { name: 'Orbits' }).textContent).toBe('Orbits')
    expect(screen.getByRole('link').querySelector('.sx-press-name-copy')?.getAttribute('data-words')).toBe('Orbits')
  })

  it('does not move when it cannot be used, and still passes its events on', async () => {
    const onPointerDown = vi.fn()
    show(<PressFace href="#/course/one" aria-disabled="true" onPointerDown={onPointerDown}>One</PressFace>)
    fireEvent.pointerDown(screen.getByRole('link'), { button: 0 })
    await settle()
    expect(onPointerDown).toHaveBeenCalledOnce()
    expect(face().style.transform).toBe('none')
  })
})
