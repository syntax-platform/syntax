import { useRef } from 'react'
import { fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Marks, useMarks } from './Marks'

function Bar({ current }: { current: 'library' | 'community' | 'create' }) {
  const nav = useRef<HTMLElement>(null)
  const layer = useRef<HTMLSpanElement>(null)
  useMarks(nav, layer, current)
  return (
    <nav ref={nav} data-marks="">
      <a href="/library" data-mark-item="" aria-current={current === 'library' ? 'page' : undefined}>Library</a>
      <a href="/community" data-mark-item="" aria-current={current === 'community' ? 'page' : undefined}>Community</a>
      <a href="/create" data-mark-item="" aria-current={current === 'create' ? 'page' : undefined}>Create</a>
      <Marks ref={layer} />
    </nav>
  )
}

function stubGeometry() {
  const spans: Record<string, [number, number]> = {
    Library: [10, 90],
    Community: [120, 230],
    Create: [260, 340],
  }
  const origRange = document.createRange.bind(document)
  vi.spyOn(document, 'createRange').mockImplementation(() => {
    const range = origRange()
    let text = ''
    const origSelect = range.selectNodeContents.bind(range)
    range.selectNodeContents = (node: Node) => {
      text = node.textContent ?? ''
      origSelect(node)
    }
    range.getBoundingClientRect = () => {
      const [left, right] = spans[text] ?? [0, 0]
      return { left, right, top: 0, bottom: 20, width: right - left, height: 20, x: left, y: 0, toJSON: () => ({}) }
    }
    return range
  })
}

describe('Marks hover echo independence', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('swipes echo away in place on chosen tab instead of sliding into the active mark, and skips over it to the far side', () => {
    stubGeometry()
    const { container, getByText } = render(<Bar current="community" />)
    const layer = container.querySelector<HTMLElement>('.sx-marks')!
    const echo = container.querySelector<HTMLElement>('.sx-echo')!
    const mark = container.querySelector<HTMLElement>('.sx-mark')!

    // Active mark starts on Community [120, 230].
    expect(mark.style.transform).toContain('translateX(120.00px)')

    // Hover Library (left of chosen Community): echo sits on Library [10, 90].
    fireEvent.pointerOver(getByText('Library'), { pointerType: 'mouse', clientX: 40, buttons: 0 })
    expect(layer.hasAttribute('data-pointed')).toBe(true)
    expect(echo.style.transform).toContain('translateX(10.00px)')

    // Move onto chosen Community: echo collapses at Library's right edge (90px), NEVER moving onto Community [120, 230].
    const markBefore = mark.style.transform
    fireEvent.pointerOver(getByText('Community'), { pointerType: 'mouse', clientX: 150, buttons: 0 })
    expect(layer.hasAttribute('data-pointed')).toBe(false)
    expect(echo.style.transform).toContain('translateX(90.00px)')
    expect(echo.style.transform).toContain('scaleX(0.0000)')
    expect(mark.style.transform).toBe(markBefore)

    // Move onto Create (right of chosen Community): echo opens cleanly on Create [260, 340].
    fireEvent.pointerOver(getByText('Create'), { pointerType: 'mouse', clientX: 280, buttons: 0 })
    expect(layer.hasAttribute('data-pointed')).toBe(true)
    expect(echo.style.transform).toContain('translateX(260.00px)')

    // Leave nav completely: echo collapses locally inside Create instead of snapping back into Community.
    fireEvent.pointerLeave(container.querySelector('nav')!, { pointerType: 'mouse', clientX: 310 })
    expect(layer.hasAttribute('data-pointed')).toBe(false)
    expect(echo.style.transform).toContain('translateX(310.00px)')
    expect(echo.style.transform).toContain('scaleX(0.0000)')
  })
})
