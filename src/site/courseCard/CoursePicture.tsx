import { useEffect, useRef } from 'react'
import { logWarn } from '../core/log'
import { sceneById } from './scenes'
import { gleamColumn, GLEAM_STEPS, paintScene } from './picturePaint'
import { SCENE_H, SCENE_W } from './pixels'
import { pixelScale } from './scale'

let warned = false

function warnIfCanvasMissing(): void {
  if (warned) return
  warned = true
  logWarn(
    'library',
    'library.picture_unavailable',
    'A course picture could not be drawn. The name is still here, so you can open the course.',
  )
}

export interface CoursePictureProps {
  sceneId: string
  active: boolean
  finished: boolean
  reduced: boolean
}

export function CoursePicture({ sceneId, active, finished, reduced }: CoursePictureProps) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const held = useRef({ index: 0, forScene: '' })
  const scene = sceneById(sceneId)

  useEffect(() => {
    const box = boxRef.current
    const canvas = canvasRef.current
    if (!scene) {
      warnIfCanvasMissing()
      return
    }
    if (!box || !canvas) return
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) {
      warnIfCanvasMissing()
      return
    }

    canvas.width = SCENE_W
    canvas.height = SCENE_H
    const image = context.createImageData(SCENE_W, SCENE_H)
    if (held.current.forScene !== scene.id) {
      held.current = { index: scene.rest[0] ?? 0, forScene: scene.id }
    }
    const play = {
      phase: 'idle' as 'idle' | 'play' | 'settle',
      gleam: -1,
      acc: 0,
      gleamAcc: 0,
    }
    let raf = 0
    let last = 0

    const paint = () => {
      const frame = scene.frames[held.current.index] ?? scene.frames[0]
      paintScene(image, frame, scene.palette, gleamColumn(play.gleam), finished)
      context.putImageData(image, 0, 0)
      box.dataset.frame = String(held.current.index)
      box.dataset.playing = play.phase === 'idle' ? 'false' : 'true'
    }

    const tick = (now: number) => {
      const dt = last === 0 ? 16 : Math.min(48, now - last)
      last = now
      if (play.phase !== 'idle') {
        play.acc += dt
        while (play.acc >= scene.frameMs && play.phase !== 'idle') {
          play.acc -= scene.frameMs
          const next = (held.current.index + 1) % scene.frames.length
          held.current.index = next
          if (play.phase === 'settle' && scene.rest.includes(next)) play.phase = 'idle'
        }
      }
      if (play.gleam >= 0) {
        play.gleamAcc += dt
        if (play.gleamAcc >= 70) {
          play.gleamAcc = 0
          play.gleam += 1
          if (play.gleam >= GLEAM_STEPS) play.gleam = -1
        }
      }
      paint()
      if (play.phase !== 'idle' || play.gleam >= 0) raf = window.requestAnimationFrame(tick)
      else raf = 0
    }

    const kick = () => {
      if (raf === 0 && (play.phase !== 'idle' || play.gleam >= 0)) {
        last = 0
        raf = window.requestAnimationFrame(tick)
      }
    }

    if (reduced) {
      play.phase = 'idle'
      held.current.index = scene.rest[0] ?? 0
      play.gleam = -1
      paint()
    } else if (active) {
      play.phase = 'play'
      if (finished) play.gleam = 0
      kick()
    } else if (!scene.rest.includes(held.current.index)) {
      play.phase = 'settle'
      kick()
    } else {
      paint()
    }

    const place = () => {
      const rect = box.getBoundingClientRect()
      const scale = pixelScale(rect.width, rect.height)
      const width = SCENE_W * scale
      const height = SCENE_H * scale
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      canvas.style.left = `${Math.round((rect.width - width) / 2)}px`
      canvas.style.top = `${Math.round((rect.height - height) / 2)}px`
    }
    place()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place)
    observer?.observe(box)

    const onHide = () => {
      if (document.visibilityState === 'hidden' && raf) {
        window.cancelAnimationFrame(raf)
        raf = 0
      } else if (document.visibilityState === 'visible') {
        kick()
      }
    }
    document.addEventListener('visibilitychange', onHide)

    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      observer?.disconnect()
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [active, finished, reduced, scene])

  if (!scene) {
    return <span className="sx-cc-picture is-missing" data-scene={sceneId} />
  }

  return (
    <span
      ref={boxRef}
      className="sx-cc-picture"
      data-scene={scene.id}
      data-playing="false"
      style={{ background: scene.palette[0] }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="sx-cc-canvas" width={SCENE_W} height={SCENE_H} />
    </span>
  )
}
