import { useState, type CSSProperties } from 'react'
import { SyntaxWord, type Made } from '../components/SyntaxWord'
import { Button } from '../ui/action'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import './devWord.css'

const WAYS: readonly { made: Made; name: string }[] = [
  { made: 'halves', name: 'Halves That Lock, in Use' },
  { made: 'cut', name: 'Up out of the Line' },
  { made: 'drawn', name: 'Written' },
]
const SPEEDS = [
  { value: '1', label: 'Full Speed' },
  { value: '0.25', label: 'A Quarter' },
  { value: '0.1', label: 'A Tenth' },
] as const

/** The start of the bar as it is on an open Home, in one theme whatever the page is in. */
function Bar({ night = false, ...word }: { made: Made; out: boolean; glint: boolean; night?: boolean }) {
  return (
    <div className="sx-dev-word-bar" data-theme={night ? 'dark' : 'light'}>
      <SyntaxWord {...word} />
      <span>Library</span>
      <span>Community</span>
      <span>Create</span>
    </div>
  )
}

/** The ways the name can come in, large and at the size of the bar, by day and by night, at any speed. */
export function DevWordPage() {
  const [out, setOut] = useState(false)
  const [played, setPlayed] = useState(false)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]['value']>('1')
  const play = () => {
    setPlayed(true)
    setOut(true)
    window.setTimeout(() => setOut(false), 400 / Number(speed))
  }
  return (
    <div className="sx-dev-word" style={{ '--slow': 1 / Number(speed) } as CSSProperties}>
      <h1>The Name</h1>
      <div className="sx-dev-word-row">
        <Button variant="primary" onClick={play}>Play</Button>
        <CapsuleControl ariaLabel="Speed" choices={SPEEDS} value={speed} onChange={setSpeed} />
      </div>
      {WAYS.map(({ made, name }, i) => {
        const word = { made, out, glint: played && !out }
        return (
          <section key={made} aria-label={`${i + 1}. ${name}`}>
            <h2>{`${i + 1}. ${name}`}</h2>
            <div className="sx-dev-word-large"><SyntaxWord {...word} /></div>
            <div className="sx-dev-word-row">
              <Bar {...word} />
              <Bar {...word} night />
            </div>
          </section>
        )
      })}
    </div>
  )
}
