// The robot's voice. Every sentence is a recording of its own, which the server makes when a course is saved
// (server/src/voice.ts). What has none is not said, and nothing waits for it.
import { saidOf, type AloudSentence } from '@syntax-platform/course/aloud'
import { logWarn } from '../../core/log'
import { serverUrl } from '../../core/server'

interface Recording { id: string; /** When each word begins and ends, in seconds. */ words: readonly (readonly [number, number])[]; /** Two digits for each moment: how loud, and how broad its mouth is. */ mouth: string }
export interface Line { sentence: AloudSentence; recording: Recording }
export interface Said { line: number; /** The word it is at, or -1 before the first. */ word: number; loud: number; broad: number }

const MOMENTS = 30
/** Between two sentences. */
const BREATH_MS = 130
/** A mark is at its word as the word begins, not after it. */
const EARLY = 0.06
/** As many as the server takes at once. */
const AT_ONCE = 60

const known = new Map<string, Recording>()
/** What is on its way, so nothing is asked for twice. */
const asking = new Map<string, Promise<boolean>>()
async function learns(part: readonly string[]): Promise<boolean> {
  const answer = await fetch(`${serverUrl()}/api/voice`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sentences: part }) })
  if (!answer.ok) return false
  const { recordings } = await answer.json() as { recordings: (Recording | null)[] }
  recordings.forEach((recording, n) => { if (recording) known.set(part[n]!, recording) })
  return true
}
/** The recordings of these sentences, or null when one of them has none: half a page is not read. */
export async function linesOf(sentences: readonly AloudSentence[]): Promise<Line[] | null> {
  if (!serverUrl() || !sentences.length) return null
  const asked = [...new Set(sentences.map(saidOf))].filter(said => !known.has(said))
  for (let i = 0; i < asked.length; i += AT_ONCE) {
    const part = asked.slice(i, i + AT_ONCE)
    const name = part.join('\n\n')
    if (!asking.has(name)) asking.set(name, learns(part).finally(() => asking.delete(name)))
    if (!await asking.get(name)) return null
  }
  const lines = sentences.flatMap(sentence => { const recording = known.get(saidOf(sentence)); return recording ? [{ sentence, recording }] : [] })
  return lines.length === sentences.length ? lines : null
}

const sounds = new Map<string, Promise<string>>()
/** Fetched before it is needed, so there is no gap between two sentences. */
function soundOf({ recording: { id } }: Line): Promise<string> {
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
const thePlayer = () => (player ??= new Audio())

export function speakerOf() {
  const audio = thePlayer()
  let [turn, at] = [0, -1]
  let lines: readonly Line[] = []
  let clock = { said: 0, when: 0 }
  let wait = 0
  let over: ((how: 'done' | 'blocked') => void) | null = null

  const next = async (mine: number) => {
    at += 1
    const line = lines[at]
    if (!line) { const done = over; at = -1; lines = []; over = null; done?.('done'); return }
    if (lines[at + 1]) void soundOf(lines[at + 1]!).catch(() => undefined)
    try {
      const url = await soundOf(line)
      if (mine !== turn) return
      audio.src = url
      clock = { said: 0, when: performance.now() }
      await audio.play()
    } catch (error) {
      if (mine !== turn) return
      const blocked = error instanceof DOMException && error.name === 'NotAllowedError'
      if (!blocked) logWarn('lesson', 'lesson.voice_failed', String(error), { recording: line.recording.id })
      const done = over
      at = -1; lines = []; over = null
      done?.(blocked ? 'blocked' : 'done')
    }
  }
  const ended = () => { const mine = turn; if (at >= 0) wait = window.setTimeout(() => void next(mine), BREATH_MS) }
  audio.addEventListener('ended', ended)

  const stop = () => { turn += 1; window.clearTimeout(wait); at = -1; lines = []; over = null; audio.pause() }
  return {
    say(all: readonly Line[], done: (how: 'done' | 'blocked') => void) { stop(); lines = all; over = done; void next(turn) },
    stop,
    /** What is being said at this moment, or null when nothing is. */
    now(): Said | null {
      const line = lines[at]
      if (!line) return null
      // Some browsers move their clock only a few times a second.
      const now = performance.now()
      if (audio.currentTime !== clock.said) clock = { said: audio.currentTime, when: now }
      const time = clock.said + (audio.paused ? 0 : Math.min(0.25, (now - clock.when) / 1000))
      const moment = Math.floor(time * MOMENTS) * 2, { mouth, words } = line.recording
      let word = -1
      while (word + 1 < words.length && words[word + 1]![0] <= time + EARLY) word += 1
      const loud = audio.paused ? 0 : Number(mouth[moment] ?? 0) / 9
      return { line: at, word, loud, broad: Number(mouth[moment + 1] ?? 5) / 9 }
    },
    end() { stop(); audio.removeEventListener('ended', ended) },
  }
}
export type Speaker = ReturnType<typeof speakerOf>
