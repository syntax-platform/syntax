import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { sceneArrived } from '../../shell/space/scenes'
import { OpenSky } from '../../shell/World'
import { prepareSound } from './introSound'
import { play } from './moves'
import './intro.css'

/** In ms, from where the voice begins in audio/welcome.m4a: the S opens as the word is spoken, and closes while it fades. */
const OPEN_AT = 240
const CLOSE_AT = 2350
const SKY_MS = 700
const LEAD = 20

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))

const WORD = 'welcome'
/** How far each half stands off the word, as a share of its width. */
const ROOM = 0.07
/** What stays free at each side of the window, as a share of it. */
const SIDE = 0.085

function wordOf(edge: boolean): HTMLElement {
  const word = document.createElement('b')
  word.className = edge ? 'boot-word is-edge' : 'boot-word'
  for (const letter of WORD) {
    const el = document.createElement('i')
    el.textContent = letter
    word.append(el)
  }
  return word
}

const moving = (sky: Element) => [...sky.querySelectorAll('[data-move]')].map(part => part.getAnimations?.()[0])

/** The colours of the start-up screen turn into today's picture, in the place where Home has it. */
function openSky(layer: HTMLElement): { meet: () => void; close: () => void } {
  const ground = layer.querySelector('.boot-ground')
  if (!ground) return { meet() {}, close() {} }
  const box = document.createElement('div')
  ground.append(box)
  const root = createRoot(box)
  void sceneArrived().then(() => {
    if (!box.isConnected) return
    flushSync(() => root.render(createElement(OpenSky)))
    box.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: SKY_MS, easing: 'ease-out' })
  })
  return {
    /** What moves in the page's own picture goes to where it is in this one, so that nothing jumps when that is seen again. */
    meet() {
      const mine = moving(box)
      for (const sky of document.querySelectorAll('.sx-shell > .sx-world')) {
        moving(sky).forEach((animation, i) => {
          const now = mine[i]?.currentTime
          if (animation && now != null) animation.currentTime = now
        })
      }
    },
    close() {
      root.unmount()
      box.remove()
    },
  }
}

/** Skipping takes two presses, so that nobody does it by accident: the first shows how. */
function offerSkip(layer: HTMLElement): { skipped: Promise<void>; end: () => void } {
  const button = document.createElement('button')
  button.className = 'boot-skip'
  button.textContent = 'Skip'
  let skip = () => {}
  const skipped = new Promise<void>(resolve => {
    skip = resolve
  })
  const show = () => {
    if (!button.isConnected) layer.append(button)
  }
  const onKey = (event: KeyboardEvent) => {
    // A held key is left over from before; a browser shortcut still does its own job.
    if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
    event.preventDefault()
    event.stopPropagation()
    if (button.isConnected && ['Enter', ' ', 'Escape'].includes(event.key)) return skip()
    show()
    button.focus({ preventScroll: true })
  }
  button.addEventListener('click', skip)
  layer.addEventListener('click', show)
  window.addEventListener('keydown', onKey, true)
  return {
    skipped,
    end() {
      button.remove()
      layer.removeEventListener('click', show)
      window.removeEventListener('keydown', onKey, true)
    },
  }
}

export interface IntroOptions {
  /** The start-up screen (index.html), with the S standing in the middle of it. */
  layer: HTMLElement
  sound: boolean
  /** Made inside the click that asked for the intro, so its sound is allowed. */
  audioContext?: AudioContext
  /** Ends it at once, as Skip does. */
  signal?: AbortSignal
}

/**
 * The S says welcome: the light goes down and it creeps open while the sound builds up, then the word comes out of it, stands
 * between its halves for as long as the voice holds it, and goes back into it while the voice fades into Syntax.
 */
export async function playIntro({ layer, sound, audioContext, signal }: IntroOptions): Promise<void> {
  const mark = layer.querySelector<HTMLElement>('.boot-s')
  const ground = layer.querySelector<HTMLElement>('.boot-ground')
  if (!mark || !ground || typeof mark.animate !== 'function') return
  const words = [wordOf(true), wordOf(false)]
  const dim = document.createElement('div')
  dim.className = 'boot-dim'
  /** How far the halves go, and how much smaller all of it is where the window is too narrow for that. */
  const size = () => {
    const apart = words[1]!.offsetWidth * (0.5 + ROOM)
    const fit = Math.min(1, (window.innerWidth * (1 - 2 * SIDE)) / (mark.offsetWidth + 2 * apart))
    mark.style.setProperty('--word-fit', String(fit))
    mark.style.setProperty('--word-apart', `${apart * fit}px`)
  }
  const sky = openSky(layer)
  let offer: ReturnType<typeof offerSkip> | undefined
  try {
    const voice = sound ? await prepareSound(audioContext) : undefined
    await Promise.race([document.fonts?.load('800 1em "Plus Jakarta Sans Variable"').catch(() => []), wait(400)])
    // Under the halves, so the S closes over them.
    mark.prepend(...words)
    ground.append(dim)
    size()
    window.addEventListener('resize', size)
    const rise = voice?.riseMs ?? 0
    const moves = play({ mark, dim, words }, { opens: LEAD + rise + OPEN_AT, closes: LEAD + rise + CLOSE_AT })
    voice?.start(LEAD)
    offer = offerSkip(layer)
    const ended = new Promise<void>(resolve => {
      if (signal?.aborted) resolve()
      signal?.addEventListener('abort', () => resolve(), { once: true })
    })
    const skipped = await Promise.race([moves.done.then(() => false), offer.skipped.then(() => true), ended.then(() => true)])
    if (skipped) {
      voice?.stop()
      await moves.skip()
    }
  } finally {
    offer?.end()
    window.removeEventListener('resize', size)
    for (const el of [...words, dim]) el.remove()
    sky.meet()
    window.setTimeout(sky.close, SKY_MS)
  }
}
