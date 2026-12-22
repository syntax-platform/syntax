import { prepareSound } from './introSound'

/** In ms, on audio/welcome.m4a: the S opens as the word is spoken, and closes when its voice lets go. */
const OPEN_AT = 240
const CLOSE_AT = 1560
const MOVE_MS = 560
const LEAD = 60

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms))

export interface IntroOptions {
  /** The start-up screen (index.html), with the S standing in the middle of it. */
  layer: HTMLElement
  sound: boolean
  /** Made inside the click that asked for the intro, so its sound is allowed. */
  audioContext?: AudioContext
}

/**
 * The S says welcome: it opens the way it does on Home, the word stands between its halves for as long as the voice holds
 * it, and it closes. Any key or press closes it at once, from wherever it is. The music goes on into Syntax.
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
  const word = document.createElement('b')
  word.className = 'boot-word'
  word.textContent = 'welcome'
  const soundReady = sound ? prepareSound(true, audioContext) : undefined
  let skipped = false
  void skipping.then(() => { skipped = true })
  try {
    const [music] = await Promise.race([
      Promise.all([soundReady, Promise.race([document.fonts?.load('800 1em "Plus Jakarta Sans Variable"').catch(() => []), wait(400)])]),
      skipping.then(() => [undefined] as const),
    ])
    if (skipped) return
    mark.append(word)
    mark.style.setProperty('--apart', `${word.offsetWidth / 2}px`)
    music?.start(LEAD, CLOSE_AT)
    await Promise.race([wait(LEAD + OPEN_AT), skipping])
    if (skipped) return
    mark.dataset.open = ''
    await Promise.race([wait(CLOSE_AT - OPEN_AT), skipping])
    delete mark.dataset.open
    if (!skipped) music?.arrive()
    await wait(MOVE_MS)
  } finally {
    void soundReady?.then(music => music.stop())
    word.remove()
    window.removeEventListener('keydown', onKey, true)
    layer.removeEventListener('pointerdown', skip)
  }
}
