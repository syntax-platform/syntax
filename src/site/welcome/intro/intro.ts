import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { sceneArrived } from '../../shell/space/scenes'
import { OpenSky } from '../../shell/World'
import { prepareSound } from './introSound'

/** In ms, from where the voice begins in audio/welcome.m4a: the S opens as the word is spoken, and closes when its voice lets go. */
const OPEN_AT = 240
const CLOSE_AT = 1560
/** The halves have met by then; the rest of their movement is under a pixel. */
const MEET_MS = 500
const SKY_MS = 700
const LEAD = 20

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

/** A browser lets a page make sound only once somebody has pressed something, so the S asks for that and waits. False when they would rather go on without. */
function pressed(layer: HTMLElement, onPress: () => void): Promise<boolean> {
  const ask = document.createElement('button')
  ask.className = 'boot-ask'
  ask.textContent = window.matchMedia?.('(pointer: coarse)').matches ? 'Tap Anywhere' : 'Press Anywhere'
  layer.append(ask)
  ask.focus({ preventScroll: true })
  return new Promise<boolean>(resolve => {
    const end = (go: boolean) => {
      window.removeEventListener('keydown', onKey, true)
      layer.removeEventListener('click', onClick)
      ask.remove()
      if (go) onPress()
      resolve(go)
    }
    const onClick = () => end(true)
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || ['Shift', 'Meta', 'Control', 'Alt', 'CapsLock'].includes(event.key)) return
      event.preventDefault()
      event.stopPropagation()
      end(event.key !== 'Escape')
    }
    window.addEventListener('keydown', onKey, true)
    layer.addEventListener('click', onClick)
  })
}

/** The two halves close from wherever their breath has them. */
function gather(mark: HTMLElement) {
  for (const half of mark.querySelectorAll<HTMLElement>('[data-half]')) {
    half.animate?.([{ transform: getComputedStyle(half).transform }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' })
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
 * The S says welcome: the sky comes up behind it, it draws itself together while the sound builds up, it opens the way it does on Home, the letters come out of it and stand
 * between its halves for as long as the voice holds them, and it closes over them while the voice fades into Syntax. Any key
 * or press closes it at once, from wherever it is.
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
  const words = [wordOf(true), wordOf(false)]
  const closeSky = openSky(layer)
  const soundReady = sound ? prepareSound(audioContext) : undefined
  let skipped = false
  void skipping.then(() => { skipped = true })
  try {
    const heard = await soundReady
    if (heard?.held) {
      let allowed: Promise<unknown> | undefined
      if (!(await pressed(layer, () => { allowed = heard.allow() }))) return heard.stop()
      await allowed
    }
    window.addEventListener('keydown', onKey, true)
    layer.addEventListener('pointerdown', skip)
    const [voice] = await Promise.race([
      Promise.all([soundReady, Promise.race([document.fonts?.load('800 1em "Plus Jakarta Sans Variable"').catch(() => []), wait(400)])]),
      skipping.then(() => [undefined] as const),
    ])
    if (skipped) return
    // Under the halves, so the S closes over them.
    mark.prepend(...words)
    const apart = words[1]!.offsetWidth * (0.5 + ROOM)
    mark.style.setProperty('--apart', `${apart}px`)
    mark.style.setProperty('--fit', String(Math.min(1, (window.innerWidth * (1 - 2 * SIDE)) / ((mark.offsetWidth + 2 * apart) * NEARER))))
    voice?.start(LEAD)
    const rise = voice?.riseMs ?? 0
    if (rise) {
      gather(mark)
      mark.style.setProperty('--rise', `${LEAD + rise + OPEN_AT}ms`)
      mark.dataset.rising = ''
    }
    await Promise.race([wait(LEAD + rise + OPEN_AT), skipping])
    delete mark.dataset.rising
    if (skipped) return
    mark.dataset.open = ''
    await Promise.race([wait(CLOSE_AT - OPEN_AT), skipping])
    delete mark.dataset.open
    await wait(MEET_MS)
  } finally {
    if (skipped) void soundReady?.then(voice => voice.stop())
    for (const word of words) word.remove()
    window.setTimeout(closeSky, SKY_MS)
    window.removeEventListener('keydown', onKey, true)
    layer.removeEventListener('pointerdown', skip)
  }
}
