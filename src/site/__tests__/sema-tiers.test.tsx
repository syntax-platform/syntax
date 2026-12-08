import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  COMPACT_FACES,
  CORE_MOODS,
  MICRO_FACES,
  MIN_SEMA_SIZE,
  SEMA_TIERS,
  clampSemaSize,
  resolveArtPixelSize,
  resolveCoreMood,
  resolveFaceStyle,
  selectSemaTier,
} from '../sema/pixel/tiers'
import { PixelSema } from '../sema/pixel/PixelSema'

describe('Sema pixel size tiers and minimum clamp', () => {
  it('clamps sizes below the minimum to 24 CSS px', () => {
    expect(MIN_SEMA_SIZE).toBe(24)
    expect(clampSemaSize(0)).toBe(24)
    expect(clampSemaSize(-10)).toBe(24)
    expect(clampSemaSize(12)).toBe(24)
    expect(clampSemaSize(23.4)).toBe(24)
    expect(clampSemaSize(Number.NaN)).toBe(24)
    expect(clampSemaSize(Number.POSITIVE_INFINITY)).toBe(24)
    expect(clampSemaSize(24)).toBe(24)
    expect(clampSemaSize(34)).toBe(34)
    expect(clampSemaSize(120)).toBe(120)
  })

  it('selects the right hand-tuned tier for every size range', () => {
    expect(selectSemaTier(12).id).toBe('24')
    expect(selectSemaTier(24).id).toBe('24')
    expect(selectSemaTier(27).id).toBe('24')
    expect(selectSemaTier(28).id).toBe('32')
    expect(selectSemaTier(32).id).toBe('32')
    expect(selectSemaTier(34).id).toBe('32')
    expect(selectSemaTier(39).id).toBe('32')
    expect(selectSemaTier(40).id).toBe('48')
    expect(selectSemaTier(48).id).toBe('48')
    expect(selectSemaTier(55).id).toBe('48')
    expect(selectSemaTier(56).id).toBe('64')
    expect(selectSemaTier(64).id).toBe('64')
    expect(selectSemaTier(79).id).toBe('64')
    expect(selectSemaTier(80).id).toBe('96')
    expect(selectSemaTier(96).id).toBe('96')
    expect(selectSemaTier(111).id).toBe('96')
    expect(selectSemaTier(112).id).toBe('128')
    expect(selectSemaTier(120).id).toBe('128')
    expect(selectSemaTier(128).id).toBe('128')
    expect(selectSemaTier(168).id).toBe('128')
  })

  it('resolves integer art pixel sizes across all tiers and preserves hero steps', () => {
    for (const tier of SEMA_TIERS) {
      const fullPx = resolveArtPixelSize(tier.nominalSize, 'full')
      const facePx = resolveArtPixelSize(tier.nominalSize, 'face')
      expect(Number.isInteger(fullPx) && fullPx >= 1).toBe(true)
      expect(Number.isInteger(facePx) && facePx >= 1).toBe(true)
    }
    expect(resolveArtPixelSize(120, 'full')).toBe(3)
    expect(resolveArtPixelSize(168, 'full')).toBe(4)
  })

  it('defines hand-crafted micro and compact stamps for every core mood', () => {
    for (const mood of CORE_MOODS) {
      expect(resolveCoreMood(mood)).toBe(mood)
      for (const table of [MICRO_FACES, COMPACT_FACES]) {
        const stamp = table[mood]
        expect(stamp.leftEye.length).toBeGreaterThan(0)
        expect(stamp.rightEye.length).toBeGreaterThan(0)
        expect(stamp.mouth.length).toBeGreaterThan(0)
      }
    }
    expect(resolveFaceStyle(14, selectSemaTier(24))).toBe('micro')
    expect(resolveFaceStyle(18, selectSemaTier(32))).toBe('compact')
    expect(resolveFaceStyle(26, selectSemaTier(96))).toBe('standard')
  })

  it('clamps PixelSema DOM size to minimum and supports face variant', () => {
    const { container, rerender } = render(
      <PixelSema size={12} expression="angry" animationPaused={true} decorative={true} />,
    )
    const host = container.querySelector('.sx-pixel-sema') as HTMLElement
    expect(host).not.toBeNull()
    expect(host.dataset.semaSize).toBe('24')
    expect(host.dataset.semaTier).toBe('24')
    expect(host.dataset.semaVariant).toBe('full')

    rerender(
      <PixelSema
        variant="face"
        size={42}
        expression="happy"
        interactive={true}
        animationPaused={true}
      />,
    )
    const faceHost = container.querySelector('.sx-pixel-sema') as HTMLElement
    expect(faceHost.classList.contains('sx-pixel-sema-face')).toBe(true)
    expect(faceHost.dataset.semaVariant).toBe('face')
    expect(faceHost.style.width).toBe('42px')
    expect(faceHost.style.height).toBe('42px')
  })
})
