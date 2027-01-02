import { aloud } from '@syntax-platform/course/aloud'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

class Player extends EventTarget { src = ''; muted = false; paused = true; ended = false; currentTime = 0; playbackRate = 1; defaultPlaybackRate = 1; play() { this.paused = false; return Promise.resolve() } pause() { this.paused = true } }
let player: Player, now = 0

beforeEach(() => {
  vi.resetModules()
  now = 1000
  vi.stubGlobal('Audio', function () { return (player = new Player()) })
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('sound')))
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  URL.createObjectURL = () => 'blob:sound'
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('is at no word before there is a sound, goes on between two moves of the clock, and never back', async () => {
  const { speakerOf } = await import('./speaker')
  const speaker = speakerOf(), recording = { id: 'a', mouth: '', words: [[0.1, 0.3], [0.3, 0.6], [0.6, 0.9]] as [number, number][] }
  speaker.say({ sentences: aloud('One two three.'), recording: () => Promise.resolve(recording) }, () => {})
  await vi.waitFor(() => expect(player.paused).toBe(false))
  const at = (clock: number, later: number) => { player.currentTime = clock; now += later; return speaker.now()!.word }
  expect([at(0, 200), at(0, 200)]).toEqual([-1, -1])
  expect([at(0.1, 20), at(0.1, 200), at(0.15, 20), at(0.6, 300)]).toEqual([0, 1, 1, 2])
})
