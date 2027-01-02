// The robot's voice. Every sentence has a sound of its own, which the server makes the first time anybody asks for it
// (server/src/voice.ts says how to ask). What has none is not said, and nothing waits for it.
import { saidOf, type AloudSentence } from '@syntax-platform/course/aloud'
import { getSessionToken } from '../../core/auth/sessionToken'
import { logWarn } from '../../core/log'
import { serverUrl } from '../../core/server'
import { isDriven } from '../../core/sound/driven'
import { voiceIsHere } from './voiceHere'

interface Recording { id: string; /** When each word begins and ends, in seconds. */ words: readonly (readonly [number, number])[]; /** Two digits for each moment: how loud, and how broad its mouth is. */ mouth: string }
/** Sentences on their way to being said. The first can be spoken while the last is still being made. */
export interface Telling { sentences: readonly AloudSentence[]; /** The sound of one of them, or null when it will have none. */ recording: (n: number) => Promise<Recording | null> }
export interface Said { line: number; /** The word it is at, or -1 before the first. */ word: number; loud: number; broad: number }

const MOMENTS = 30
/** A mark is at its word as the word begins, not after it. */
const EARLY = 0.06
/** As many as the server takes at once. */
const AT_ONCE = 120
/** A page is asked for so many times at the most, and once more when the server did not answer. */
const [ASKS, RESTS_MS] = [40, 2000]

const known = new Map<string, Recording>()
const rests = (ms: number, signal: AbortSignal) => new Promise<void>(done => { const timer = window.setTimeout(done, ms); signal.addEventListener('abort', () => { window.clearTimeout(timer); done() }, { once: true }) })

async function asks(left: readonly string[], courseId: string, signal: AbortSignal, ahead?: true): Promise<boolean> {
  const token = await getSessionToken()
  const answer = await fetch(`${serverUrl()}/api/voice`, {
    method: 'POST', signal, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ sentences: left, courseId, ahead }),
  })
  if (!answer.ok) throw new Error(`${answer.status}`)
  const { recordings, more } = await answer.json() as { recordings: (Recording | null)[]; more: boolean }
  recordings.forEach((recording, n) => { if (recording) known.set(left[n]!, recording) })
  if (more || recordings.some(Boolean)) voiceIsHere()
  return more
}
const unknown = (all: readonly string[]) => [...new Set(all)].filter(said => !known.has(said))

/** Has these made for later, and waits for none of them. False when there is no voice here. */
export async function soon(all: readonly string[], courseId: string, signal: AbortSignal): Promise<boolean> {
  const left = unknown(all).slice(0, AT_ONCE)
  if (!serverUrl()) return false
  const comes = left.length ? await asks(left, courseId, signal, true).catch(() => false) : true
  return comes || all.some(said => known.has(said))
}

export function tellingOf(sentences: readonly AloudSentence[], courseId: string, signal: AbortSignal): Telling {
  const all = sentences.map(saidOf), waits = new Map<string, ((recording: Recording | null) => void)[]>()
  let over = !serverUrl()
  const tells = () => { for (const [said, heard] of waits) if (over || known.has(said)) { heard.forEach(one => one(known.get(said) ?? null)); waits.delete(said) } }
  void (async () => {
    let again = true
    for (let n = 0, left = unknown(all); n < ASKS && left.length && !over && !signal.aborted; n++, left = unknown(all)) {
      try {
        if (!await asks(left.slice(0, AT_ONCE), courseId, signal) && left.length <= AT_ONCE) break
        tells()
      } catch (error) {
        if (signal.aborted) break
        if (!again) { logWarn('lesson', 'lesson.voice_missing', String(error), { courseId }); break }
        again = false
        await rests(RESTS_MS, signal)
      }
    }
    over = true
    tells()
  })()
  return {
    sentences,
    recording(n) {
      const said = all[n]!, recording = known.get(said)
      if (recording || over) return Promise.resolve(recording ?? null)
      return new Promise(heard => waits.set(said, [...waits.get(said) ?? [], heard]))
    },
  }
}

const sounds = new Map<string, Promise<string>>()
/** Fetched before it is needed, so there is no gap between two sentences. */
function soundOf({ id }: Recording): Promise<string> {
  let sound = sounds.get(id)
  if (!sound) {
    sound = fetch(`${serverUrl()}/api/voice/${id}`).then(async answer => {
      if (!answer.ok) throw new Error(`${answer.status}`)
      return URL.createObjectURL(await answer.blob())
    })
    sound.catch(() => sounds.delete(id))
    sounds.set(id, sound)
    if (sounds.size > 80) { const [first, url] = sounds.entries().next().value!; sounds.delete(first); void url.then(URL.revokeObjectURL, () => undefined) }
  }
  return sound
}

/** A browser lets one player make sound once somebody has touched the page, so there is only this one. */
let player: HTMLAudioElement | null = null
const thePlayer = () => {
  if (!player) { player = new Audio(); player.muted = isDriven() }
  return player
}

export function speakerOf() {
  const audio = thePlayer()
  let [turn, at] = [0, -1]
  let telling: Telling | null = null
  /** The sound of the sentence it is at, once that is there. */
  let recording: Recording | null = null
  let clock = { said: 0, when: 0 }
  /** The word it has come to. A clock that is put right a little takes none back. */
  let reached = -1
  let wait = 0
  let [pace, held] = [1, false]
  let over: ((how: 'done' | 'blocked') => void) | null = null

  const ends = (how: 'done' | 'blocked') => { const done = over; at = -1; telling = recording = over = null; done?.(how) }
  const next = async (mine: number) => {
    at += 1
    recording = null
    const here = at, all = telling
    if (!all || here >= all.sentences.length) return ends('done')
    const one = await all.recording(here)
    if (mine !== turn) return
    // Half a page is not read on with a hole in it.
    if (!one) return ends('done')
    if (here + 1 < all.sentences.length) void all.recording(here + 1).then(after => after && soundOf(after)).catch(() => undefined)
    try {
      const url = await soundOf(one)
      if (mine !== turn) return
      audio.src = url
      audio.defaultPlaybackRate = audio.playbackRate = pace
      clock = { said: 0, when: performance.now() }
      recording = one
      reached = -1
      if (!held) await audio.play()
    } catch (error) {
      if (mine !== turn) return
      const blocked = error instanceof DOMException && error.name === 'NotAllowedError'
      if (!blocked) logWarn('lesson', 'lesson.voice_failed', String(error), { recording: one.id })
      ends(blocked ? 'blocked' : 'done')
    }
  }
  const ended = () => { const mine = turn, sentence = telling?.sentences[at]; if (sentence && recording) wait = window.setTimeout(() => void next(mine), sentence.rest / pace) }
  audio.addEventListener('ended', ended)

  const stop = () => { turn += 1; window.clearTimeout(wait); at = -1; telling = recording = over = null; held = false; audio.pause() }
  return {
    say(all: Telling, done: (how: 'done' | 'blocked') => void) { stop(); telling = all; over = done; void next(turn) },
    stop,
    /** It holds its tongue where it is, and goes on from there. `cannot` is told when the browser does not let it. */
    holds(on: boolean, cannot?: () => void) {
      if (held === on || at < 0) return
      held = on
      if (on) { window.clearTimeout(wait); return audio.pause() }
      if (!recording) return
      if (audio.ended) return ended()
      clock = { said: audio.currentTime, when: performance.now() }
      const mine = turn
      audio.play().catch(() => { if (mine === turn) { held = true; cannot?.() } })
    },
    get held() { return held },
    /** The sentence it is at. */
    sentence: () => telling?.sentences[at],
    /** Says the sentence again, or, at its beginning, the one before. */
    again() {
      if (at < 0) return
      turn += 1
      window.clearTimeout(wait)
      audio.pause()
      held = false
      at = Math.max(-1, at - (audio.currentTime < 1.2 ? 2 : 1))
      void next(turn)
    },
    paced(to: number) { pace = to; audio.playbackRate = to },
    /** What is being said at this moment, or null when nothing is. */
    now(): Said | null {
      if (!recording) return null
      // Some browsers move their clock only a few times a second. Before it first moves there is no sound yet.
      const now = performance.now()
      if (audio.currentTime !== clock.said) clock = { said: audio.currentTime, when: now }
      const time = clock.said + (audio.paused || !clock.said ? 0 : Math.min(0.25, (now - clock.when) / 1000) * audio.playbackRate)
      const moment = Math.floor(time * MOMENTS) * 2, { mouth, words } = recording
      while (reached + 1 < words.length && words[reached + 1]![0] <= time + EARLY) reached += 1
      const loud = audio.paused ? 0 : Number(mouth[moment] ?? 0) / 9
      return { line: at, word: reached, loud, broad: Number(mouth[moment + 1] ?? 5) / 9 }
    },
    end() { stop(); audio.removeEventListener('ended', ended) },
  }
}
export type Speaker = ReturnType<typeof speakerOf>
