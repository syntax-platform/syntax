// Which win a page has, and playing it. See win.ts for what one is.
import { logWarn } from '../../core/log'
import { prefersReducedMotion } from '../../core/theme/reducedMotion'
import { BAR_MOVE } from '../screen/FootBar'
import { playLessonSound } from '../screen/sound'
import type { Win, WinName, WinStage } from './win'
import './wins.css'

/** "plain" is the bar rising and the piece at the top filling, which every page has already. */
const FILES: Record<Exclude<WinName, 'plain'>, () => Promise<{ win: Win }>> = {
  program: () => import('./program'),
}
const here = new Map<WinName, Win>()

/** Fetches a win while its page is worked on. One that is not here in time is not waited for. */
export async function fetchWin(name: WinName): Promise<void> {
  if (name === 'plain' || here.has(name)) return
  try {
    here.set(name, (await FILES[name]()).win)
  } catch (error) {
    logWarn('lesson', 'lesson.win_missing', String(error), { win: name })
  }
}
export const winMakesSounds = (name: WinName): boolean => !!here.get(name)?.sounds && !prefersReducedMotion()

export interface Playing { done: Promise<void>; stop(): void }

/** Plays a win over the lesson as it stands. `stop` takes away all that is left of it. */
export function playWin(name: WinName, frame: HTMLElement, soundOn: boolean): Playing | null {
  const win = here.get(name)
  const page = frame.querySelector<HTMLElement>('.sx-lesson-stage[data-stand=here] .sx-lesson-page')
  if (!win || !page || typeof page.animate !== 'function') return null
  const layer = document.createElement('div')
  layer.className = 'sx-lesson-win'
  layer.setAttribute('aria-hidden', 'true')
  const bar = frame.querySelector('.sx-foot-bar')
  // Behind what the lesson says.
  ;(bar?.closest('.sx-foot-bar-slot')?.parentElement ?? frame).append(layer)
  const moving = new Set<Animation>()
  const undo = new Set<() => void>()
  let over = false
  const stop = () => {
    if (over) return
    over = true
    moving.forEach(one => one.cancel())
    undo.forEach(back => back())
    layer.remove()
  }
  const stage: WinStage = {
    page, layer,
    async reply(delay) {
      if (bar) {
        const opening = bar.getAnimations({ subtree: true }).filter(one => one.id === BAR_MOVE)
        opening.forEach(one => one.effect?.updateTiming({ delay }))
        await Promise.allSettled(opening.map(one => one.finished))
        return
      }
      const easing = 'cubic-bezier(.2, .8, .2, 1)'
      await Promise.all([
        stage.move(frame.querySelector('.sx-lesson-band'), [{ transform: 'translateY(101%)' }, { transform: 'none' }], { duration: 300, delay, easing }),
        stage.move(frame.querySelector('.sx-lesson-said[role=status]'), [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: delay + 80, easing }),
      ])
    },
    calm: prefersReducedMotion(),
    move(el, frames, options) {
      if (over || !el) return Promise.resolve()
      const one = el.animate(frames, { fill: 'backwards', ...options })
      moving.add(one)
      return one.finished.then(() => { moving.delete(one) }, () => undefined)
    },
    mark(el, attribute) {
      el.setAttribute(attribute, '')
      const back = () => {
        undo.delete(back)
        el.removeAttribute(attribute)
      }
      undo.add(back)
      return back
    },
    cue: cue => { if (!over) playLessonSound(cue, soundOn) },
    after(ms, then) {
      const clock = window.setTimeout(() => { if (!over) then() }, ms)
      undo.add(() => window.clearTimeout(clock))
    },
  }
  const done = (async () => {
    try {
      await win.play(stage)
    } catch (error) {
      logWarn('lesson', 'lesson.win_broke', String(error), { win: name })
    } finally {
      stop()
    }
  })()
  return { done, stop }
}
