import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Sema3D } from '../sema/three/Sema3D'

it('shows the pixel Sema and says why when there is no WebGL', () => {
  const onMode = vi.fn()
  const { container } = render(<Sema3D width={300} height={200} semaHeight={120} onMode={onMode} />)
  const host = container.querySelector('[data-sema3d-mode]')
  expect(host?.getAttribute('data-sema3d-mode')).toMatch(/^2d-/)
  // The 3D canvas is the host's own child; the pixel Sema draws inside its own element instead.
  expect(host?.querySelector(':scope > canvas')).toBeNull()
  expect(container.querySelector('.sx-pixel-sema-layer')).not.toBeNull()
  expect(onMode).toHaveBeenCalledWith(expect.stringMatching(/^2d-/))
})
