import { useMemo, useRef, useState } from 'react'
import { useFold, type Box } from '../../home/foldNotch'
import '../../home/home.css'
import '../../home/homeMark.css'
import { Places } from '../../shell/Places'
import '../../shell/shell.css'
import { TheS } from '../../shell/TheS'
import { World } from '../../shell/World'
import './devMark.css'

const VERSIONS = [
  { id: 'stretch', name: '1 Stretch', says: 'The one in use. A thin even ground that grows, then stretches from the middle stroke of the S into the notch.' },
  { id: 'plate', name: '2 Plate', says: 'The S stands on one solid plate, and the plate itself is pulled out into the notch.' },
  { id: 'pixels', name: '3 Pixels', says: 'As 1, cut in the pixels of the landscape.' },
] as const
type Version = (typeof VERSIONS)[number]['id']

const plate = (mark: Box): Box => ({ x: mark.x - mark.w * 0.2, y: mark.y - mark.w * 0.2, w: mark.w * 1.4, h: mark.w * 1.4 })

/** How far a point is from the upper half of the S, in its own units. */
function hook(x: number, y: number): number {
  const stroke = (x0: number, x1: number, at: number) => Math.hypot(Math.max(x0 - x, x - x1, 0), y - at)
  const turn = x < 25.25 ? Math.abs(Math.hypot(x - 25.25, y - 24.75) - 7.25) : Infinity
  return Math.min(stroke(25.25, 46, 17.5), stroke(25.25, 32.15, 32), turn) - 4.25
}

/** The ground of one half in whole squares of the landscape: 4 CSS pixels each. */
function squares(size: number, reach: number): string {
  const cell = (4 * 38) / size
  let path = ''
  for (let y = 7; y < 57; y += cell) {
    for (let x = 7; x < 57; x += cell) if (hook(x + cell / 2, y + cell / 2) < reach) path += `M${x.toFixed(2)} ${y.toFixed(2)}h${(cell + 0.04).toFixed(2)}v${(cell + 0.04).toFixed(2)}h-${(cell + 0.04).toFixed(2)}z`
  }
  return path
}

function PixelS() {
  const size = Math.max(200, Math.min(380, 0.32 * Math.min(window.innerWidth, window.innerHeight)))
  const [rest, more] = useMemo(() => [squares(size, 1.7), squares(size, 3.2)], [size])
  return (
    <span className="sx-s" aria-hidden="true">
      {(['left', 'right'] as const).map(side => (
        <span key={side} className="sx-s-half sx-s-edge" data-half={side}>
          {[rest, more].map((path, i) => (
            <svg key={i} viewBox="13 13 38 38" data-more={i || undefined}>
              <path d={path} fill="currentColor" transform={side === 'right' ? 'rotate(180 32 32)' : undefined} />
            </svg>
          ))}
        </span>
      ))}
      <TheS className="is-ink" />
    </span>
  )
}

/** Three grounds for the S of Home, to be compared (HIGH-2, A). Point at it, hold it, press it, press it on the way. */
export function DevMarkPage() {
  const [version, setVersion] = useState<Version>(() => VERSIONS.find(v => v.id === new URLSearchParams(window.location.search).get('v'))?.id ?? 'stretch')
  const now = VERSIONS.find(v => v.id === version)!
  return (
    <div className="sx-site-root sx-shell" data-place="home">
      <World live />
      <Stage key={version} version={version} />
      <div className="sx-dev-mark">
        <p>{now.says}</p>
        {VERSIONS.map(v => (
          <button key={v.id} type="button" className="sx-btn" aria-pressed={v.id === version} onClick={() => setVersion(v.id)}>
            {v.name}
          </button>
        ))}
      </div>
    </div>
  )
}

function Stage({ version }: { version: Version }) {
  const root = useRef<HTMLDivElement>(null)
  const [apart, setApart] = useState(false)
  useFold(root, apart, version === 'plate' ? plate : undefined)
  return (
    <div className="sx-home">
      <div ref={root} className="sx-home-stage" data-apart={apart || undefined} data-version={version}>
        <Places path="/" ends inert={!apart} onNavigate={() => setApart(false)} />
        <button type="button" className="sx-home-mark" aria-expanded={apart} aria-label={apart ? 'Close' : 'Open'} data-testid="home-mark" onClick={() => setApart(!apart)}>
          {version === 'pixels' ? <PixelS /> : <TheS grows={version === 'stretch'} />}
        </button>
      </div>
    </div>
  )
}
