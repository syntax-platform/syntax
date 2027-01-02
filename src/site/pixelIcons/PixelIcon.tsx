import type { IconName } from '@syntax-platform/course/icons'
import { useLayoutEffect, useRef } from 'react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import type { CourseCoverHue } from '../library/libraryModel'
import { ICONS } from './icons'
import { paint, pixelize, SIDE } from './pixelize'
import { FRAMES, takeTurns } from './turns'
import './pixelIcon.css'

const drawn = new Map<string, ImageData>()
function frameOf(name: IconName, hue: CourseCoverHue, frame: number): ImageData {
  const key = `${name} ${hue} ${frame}`
  let image = drawn.get(key)
  if (!image) {
    const colour = COURSE_HUE_LINE_COLORS[hue].light
    const dark = [1, 3, 5].map(at => Math.round(parseInt(colour.slice(at, at + 2), 16) * 0.24)) as unknown as [number, number, number]
    drawn.set(key, (image = new ImageData(paint(pixelize(ICONS[name], frame / FRAMES), dark), SIDE, SIDE)))
  }
  return image
}

/** A course's icon, in whole pixels, without the ground it stands on. It moves when its turn comes (turns.ts). */
export function PixelIcon({ name, hue, still = false, className }: { name: IconName; hue: CourseCoverHue; still?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const draw = (frame: number) => ctx.putImageData(frameOf(name, hue, frame), 0, 0)
    draw(0)
    return still ? undefined : takeTurns(canvas, draw)
  }, [name, hue, still])
  return <canvas ref={ref} width={SIDE} height={SIDE} className={className ? `sx-icon ${className}` : 'sx-icon'} aria-hidden="true" />
}
