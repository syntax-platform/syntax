import { useEffect, useRef, useState } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import type { CourseCoverHue } from '../../library/libraryModel'
import { PixelStage } from '../../pixelCards/stage'
import { HEAD_VERSIONS, headColours, headPx, ICON_SIZE, renderHeadIcon, renderHeadScene, type HeadScene } from './headScenes'

/** A page's picture and its tile take the same version, by how many times the page has been visited. */
const versionOf = (scene: HeadScene, visit: number) => HEAD_VERSIONS[scene][visit % HEAD_VERSIONS[scene].length]!

interface HeadPictureProps {
  scene: HeadScene
  visit: number
  /** The title plate's colour, behind the picture. */
  hue: CourseCoverHue
}

/**
 * A page's pixel picture. Its height is set by the screen alone (page.css): the full picture on a big screen, the
 * compact one everywhere else, so it never changes while the page scrolls. It is drawn for the shape it is given, in
 * whole pixels, clear of the page's tile where the tile stands over it.
 */
export function PageArt({ scene, visit, hue }: HeadPictureProps) {
  const version = versionOf(scene, visit)
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dark = useShownTheme() === 'dark'
  const [size, setSize] = useState<{ w: number; h: number; px: number; clear: number } | null>(null)
  useEffect(() => {
    const node = box.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const r = node.getBoundingClientRect()
      if (r.width < 1 || r.height < 1) return
      const px = headPx(r.height)
      const w = Math.ceil(r.width / px)
      const h = Math.ceil(r.height / px)
      // The tile standing over the picture's foot: what is drawn keeps to the right of it.
      const tile = node.parentElement?.querySelector('.sx-page-icon')?.getBoundingClientRect()
      const over = tile && tile.top < r.bottom && tile.left < r.left + r.width / 3
      const clear = over ? Math.ceil((tile.right - r.left + 8) / px) : 0
      setSize(old => (old && old.w === w && old.h === h && old.px === px && old.clear === clear ? old : { w, h, px, clear }))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(node)
    // A page kept in the background is measured as nothing; it is measured again when it comes into view.
    const seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(measure)
    seen?.observe(node)
    return () => {
      watch.disconnect()
      seen?.disconnect()
    }
  }, [])
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx || !size || size.w < 8 || size.h < 8) return
    const stage = new PixelStage(size.w, size.h)
    const focus = (size.clear + (size.w - size.clear) / 2) / size.w
    renderHeadScene(stage, scene, dark, version, { focus, quietLeft: size.clear > 0, clear: size.clear, compact: size.px < 3 })
    stage.blit(ctx, ctx.createImageData(size.w, size.h))
  }, [scene, dark, size, version])
  return (
    <div ref={box} className="sx-ph-art" style={{ background: headColours(hue, dark).deep }} aria-hidden="true">
      {size && <canvas ref={canvas} width={size.w} height={size.h} className="sx-pixels" style={{ width: size.w * size.px, height: size.h * size.px }} />}
    </div>
  )
}

/** The page's icon as a small picture, on the raised tile over the picture's foot. */
export function HeadIcon({ scene, visit, hue }: HeadPictureProps) {
  const version = versionOf(scene, visit)
  const canvas = useRef<HTMLCanvasElement>(null)
  const dark = useShownTheme() === 'dark'
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const stage = new PixelStage(ICON_SIZE, ICON_SIZE)
    renderHeadIcon(stage, scene, dark, version, true)
    stage.blit(ctx, ctx.createImageData(ICON_SIZE, ICON_SIZE))
  }, [scene, dark, version])
  return (
    <span className="sx-page-icon" style={{ background: headColours(hue, dark).deep }} aria-hidden="true" data-pixel="">
      <canvas ref={canvas} width={ICON_SIZE} height={ICON_SIZE} className="sx-pixels sx-ph-icon-art" />
    </span>
  )
}
