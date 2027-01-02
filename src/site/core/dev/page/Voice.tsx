import { useEffect, useRef, useState } from 'react'
import { aloud, saidOf } from '@syntax-platform/course/aloud'
import { Key } from '../../../ui/key'
import { TextBox } from '../../../ui/textBox'
import { logError } from '../../log'

const AT = '/__syntax-dev/voice'
const FIRST = 'Take 3 from **both** sides, so $3x + 3 = 12$ becomes $3x = 9$. Does the scale stay level?'

type Profile = { [name: string]: number | string | Profile }
/** Every number of the profile by its place in it, so a setting added there is here too. */
export const numbersOf = (profile: Profile, at: string[] = []): { at: string[]; value: number }[] =>
  Object.entries(profile).flatMap(([name, value]) => (typeof value === 'object' ? numbersOf(value, [...at, name]) : typeof value === 'number' && name !== 'version' ? [{ at: [...at, name], value }] : []))

const quiet = (ms: number, stop: AbortSignal) => new Promise<void>(done => {
  const wait = window.setTimeout(done, ms)
  stop.addEventListener('abort', () => { window.clearTimeout(wait); done() }, { once: true })
})
const played = (audio: string, stop: AbortSignal) => new Promise<void>((done, failed) => {
  const sound = new Audio(`data:audio/mp4;base64,${audio}`)
  sound.onended = () => done()
  sound.onerror = () => failed(new Error('This browser could not play the sound.'))
  stop.addEventListener('abort', () => { sound.pause(); done() }, { once: true })
  sound.play().catch(failed)
})

/** Any words, said as a lesson says them, with any setting of the voice. Nothing here is kept: what sounds right goes in the profile. */
export function Voice() {
  const [profile, setProfile] = useState<Profile | null | 'none'>(null)
  const [text, setText] = useState(FIRST)
  const [changed, setChanged] = useState<Record<string, string>>({})
  const [state, setState] = useState<'quiet' | 'busy' | 'failed'>('quiet')
  const running = useRef<AbortController | null>(null)

  useEffect(() => {
    const leaving = new AbortController()
    fetch(AT, { signal: leaving.signal }).then(async answer => setProfile((answer.ok && ((await answer.json()) as { profile?: Profile }).profile) || 'none')).catch(() => { if (!leaving.signal.aborted) setProfile('none') })
    return () => { leaving.abort(); running.current?.abort() }
  }, [])

  const sentences = aloud(text)
  const say = async () => {
    const run = (running.current = new AbortController())
    setState('busy')
    try {
      const changes: Profile = {}
      for (const [place, typed] of Object.entries(changed)) {
        const [name, inner] = place.split(' ') as [string, string?]
        if (typed.trim() === '' || !Number.isFinite(Number(typed))) continue
        if (inner === undefined) changes[name] = Number(typed)
        else changes[name] = { ...(changes[name] as Profile | undefined), [inner]: Number(typed) }
      }
      for (const one of sentences) {
        const answer = await fetch(AT, { method: 'POST', body: JSON.stringify({ words: saidOf(one).split('\n'), with: changes }), signal: run.signal })
        if (!answer.ok) throw new Error(`The voice answered ${answer.status}.`)
        await played(((await answer.json()) as { audio: string }).audio, run.signal)
        await quiet(one.rest, run.signal)
        if (run.signal.aborted) return
      }
      setState('quiet')
    } catch (error) {
      if (run.signal.aborted) return
      logError('dev', 'dev.voice_failed', 'The voice could not say that.', { reason: String(error) })
      setState('failed')
    }
  }
  const stop = () => { running.current?.abort(); setState('quiet') }

  if (profile === null) return null
  return (
    <section className="dv-group" aria-label="Voice" data-testid="dev-voice">
      <h2>Voice</h2>
      {profile === 'none' ? <p className="dv-voice-none">No voice answers. Start server/voice/serve.py, then Dev with VOICE_URL.</p> : (
        <div className="dv-voice">
          <TextBox label="Say" value={text} onChange={setText} onSubmit={() => void say()} limit={900} hint={sentences.map(one => saidOf(one).replaceAll('\n', ' ')).join(' ')} />
          <div className="dv-voice-numbers">
            {numbersOf(profile).map(({ at, value }) => (
              <label key={at.join(' ')}>{at.join(' ')}<input inputMode="decimal" autoComplete="off" value={changed[at.join(' ')] ?? String(value)} onChange={event => setChanged({ ...changed, [at.join(' ')]: event.target.value })} /></label>
            ))}
          </div>
          <div className="dv-voice-keys">
            {state === 'busy' ? <Key size="small" width="words" onClick={stop}>Stop</Key> : <Key size="small" width="words" disabled={!sentences.length} onClick={() => void say()}>Hear It</Key>}
            <Key size="small" width="words" tone="quiet" disabled={!Object.keys(changed).length} onClick={() => setChanged({})}>Put Back</Key>
            {state === 'failed' && <p role="alert">The voice could not say that. The logs say why.</p>}
          </div>
        </div>
      )}
    </section>
  )
}
