import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { sceneArrived } from '../../shell/space/scenes'
import { OpenSky } from '../../shell/World'
import { prepareSound } from './introSound'

/** In ms, on audio/welcome.m4a: the S opens as the word is spoken, and closes when its voice lets go. */
const OPEN_AT = 240
const CLOSE_AT = 1560
/** The halves have met by then; the rest of their movement is under a pixel. */
const MEET_MS = 500
const SKY_MS = 700
const LEAD = 60

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))

const WORD = 'welcome'
/** How far each half stands off the word, as a share of its width. */
const ROOM = 0.07
/** What stays free at each side of the window, as a share of it, and how much nearer it all comes while it is held (index.html). */
const SIDE = 0.07
const NEARER = 1.04

function wordOf(edge: boolean): HTMLElement {
  const word = document.createElement('b')
  word.className = edge ? 'boot-word is-edge' : 'boot-word'
  for (const [i, letter] of [...WORD].entries()) {
    const el = document.createElement('i')
    el.textContent = letter
    el.style.setProperty('--from-middle', String(Math.abs(i - (WORD.length - 1) / 2)))
    word.append(el)
  }
  return word
}

/** The colours of the start-up screen turn into today's picture, in the place where Home has it. */
function openSky(layer: HTMLElement): () => void {
  const ground = layer.querySelector('.boot-ground')
  if (!ground) return () => {}
  const box = document.createElement('div')
  ground.append(box)
  const root = createRoot(box)
  void sceneArrived().then(() => {
    if (!box.isConnected) return
    flushSync(() => root.render(createElement(OpenSky)))
    // What moves in it is where it is in the picture behind, so nothing jumps when the page takes over.
    const [mine, behind] = [box, document.querySelector('.sx-shell > .sx-world')].map(el => [...(el?.querySelectorAll('[data-move]') ?? [])].map(part => part.getAnimations?.()[0]))
    mine!.forEach((animation, i) => {
      if (animation && behind![i]) animation.currentTime = behind![i].currentTime
    })
    box.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: SKY_MS, easing: 'ease-out' })
  })
  return () => {
    root.unmount()
    box.remove()
  }
}

export interface IntroOptions {
  /** The start-up screen (index.html), with the S standing in the middle of it. */
  layer: HTMLElement
  sound: boolean
  /** Made inside the click that asked for the intro, so its sound is allowed. */
  audioContext?: AudioContext
}

/**
 * The S says welcome: the sky comes up behind it, it opens the way it does on Home, the letters come out of it and stand
 * between its halves for as long as the voice holds them, and it closes over them. Any key or press closes it at once, from wherever it is. The music goes on into Syntax.
 */
export async function playIntro({ layer, sound, audioContext }: IntroOptions): Promise<void> {
  const mark = layer.querySelector<HTMLElement>('.boot-s')
  if (!mark) return
  let skip = () => {}
  const skipping = new Promise<void>(resolve => {
    skip = resolve
  })
  const onKey = (event: KeyboardEvent) => {
    // A held key is left over from before; a browser shortcut still does its own job.
    if (event.repeat) return
    if (!event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault()
      event.stopPropagation()
    }
    skip()
  }
  window.addEventListener('keydown', onKey, true)
  layer.addEventListener('pointerdown', skip)
  const words = [wordOf(true), wordOf(false)]
  const closeSky = openSky(layer)
  const soundReady = sound ? prepareSound(true, audioContext) : undefined
  let skipped = false
  void skipping.then(() => { skipped = true })
  try {
    const [music] = await Promise.race([
      Promise.all([soundReady, Promise.race([document.fonts?.load('800 1em "Plus Jakarta Sans Variable"').catch(() => []), wait(400)])]),
      skipping.then(() => [undefined] as const),
    ])
    if (skipped) return
    // Under the halves, so the S closes over them.
    mark.prepend(...words)
    const apart = words[1]!.offsetWidth * (0.5 + ROOM)
    mark.style.setProperty('--apart', `${apart}px`)
    mark.style.setProperty('--fit', String(Math.min(1, (window.innerWidth * (1 - 2 * SIDE)) / ((mark.offsetWidth + 2 * apart) * NEARER))))
    music?.start(LEAD, CLOSE_AT)
    await Promise.race([wait(LEAD + OPEN_AT), skipping])
    if (skipped) return
    mark.dataset.open = ''
    await Promise.race([wait(CLOSE_AT - OPEN_AT), skipping])
    delete mark.dataset.open
    if (!skipped) music?.arrive()
    await wait(MEET_MS)
  } finally {
    void soundReady?.then(music => music.stop())
    for (const word of words) word.remove()
    window.setTimeout(closeSky, SKY_MS)
    window.removeEventListener('keydown', onKey, true)
    layer.removeEventListener('pointerdown', skip)
  }
}
