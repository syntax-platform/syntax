import { useRef, useState } from 'react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import {
  MIN_SEMA_SIZE,
  Sema,
  type SemaExpressionName,
  type SemaLookPoint,
  type SemaSkin,
  type SemaVariant,
} from '../sema/Sema'
import { SEMA_EXPRESSIONS } from '../sema/bloub'
import type { ColorModePreference } from '../theme/colorMode'
import { Button } from '../ui/action'
import { Island, IslandHeader } from '../ui/island'
import './devSema.css'

export interface DevSemaPageProps {
  colorMode?: ColorModePreference
  onChangeColorMode?: (next: ColorModePreference) => void
}

type BenchView = 'stage' | 'grid'
type LookMode = 'cursor' | 'pad'

const VIEW_CHOICES: readonly CapsuleChoice<BenchView>[] = [
  { value: 'stage', label: 'Stage' },
  { value: 'grid', label: 'Grid' },
]

const THEME_CHOICES: readonly CapsuleChoice<'light' | 'dark'>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const SKIN_CHOICES: readonly CapsuleChoice<SemaSkin>[] = [
  { value: 'blueberry', label: 'Blueberry' },
  { value: 'cream', label: 'Cream' },
  { value: 'ink', label: 'Ink' },
]

const VARIANT_CHOICES: readonly CapsuleChoice<SemaVariant>[] = [
  { value: 'full', label: 'Full' },
  { value: 'face', label: 'Face' },
]

const LOOK_MODE_CHOICES: readonly CapsuleChoice<LookMode>[] = [
  { value: 'cursor', label: 'Live cursor' },
  { value: 'pad', label: 'Look pad' },
]

const PLAYBACK_CHOICES: readonly CapsuleChoice<'live' | 'paused'>[] = [
  { value: 'live', label: 'Live' },
  { value: 'paused', label: 'Paused' },
]

const PRESET_SIZES = [24, 44, 52, 64, 88, 96, 128, 168] as const
const GRID_SIZES = [24, 44, 64, 88, 128, 168] as const
const FACE_AVATAR_SIZES = [42, 96, 114, 136] as const

function detectTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

export function DevSemaPage({ colorMode, onChangeColorMode }: DevSemaPageProps) {
  const [view, setView] = useState<BenchView>('stage')
  const [localTheme, setLocalTheme] = useState<'light' | 'dark'>(detectTheme)
  const [skin, setSkin] = useState<SemaSkin>('blueberry')
  const [variant, setVariant] = useState<SemaVariant>('full')
  const [size, setSize] = useState<number>(128)
  const [expression, setExpression] = useState<SemaExpressionName>('neutral')
  const [lookMode, setLookMode] = useState<LookMode>('cursor')
  const [padPoint, setPadPoint] = useState<SemaLookPoint>({ x: 0, y: 0 })
  const [paused, setPaused] = useState<boolean>(false)

  const padRef = useRef<HTMLDivElement | null>(null)
  const padDraggingRef = useRef(false)

  const activeTheme: 'light' | 'dark' =
    colorMode === 'dark' ? 'dark' : colorMode === 'light' ? 'light' : localTheme

  const handleThemeChange = (next: 'light' | 'dark') => {
    setLocalTheme(next)
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next)
    }
    onChangeColorMode?.(next)
  }

  const updatePadFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1))
    const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1))
    setPadPoint({ x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)) })
  }

  return (
    <section
      className="sx-dev-sema-page"
      data-testid="page-dev-sema"
      aria-label="Sema dev bench"
    >
      <header className="sx-dev-sema-top">
        <div className="sx-dev-sema-heading">
          <h1 className="sx-dev-sema-title">Sema bench</h1>
          <p className="sx-dev-sema-lead">
            Restored #103 pixel Sema across sizes, expressions, and the circular face avatar.
          </p>
        </div>
        <div className="sx-dev-sema-top-controls">
          <CapsuleControl
            choices={VIEW_CHOICES}
            value={view}
            onChange={setView}
            ariaLabel="Bench view"
            size="compact"
            testId="dev-sema-view"
          />
          <CapsuleControl
            choices={THEME_CHOICES}
            value={activeTheme}
            onChange={handleThemeChange}
            ariaLabel="Theme"
            size="compact"
            testId="dev-sema-theme"
          />
          <CapsuleControl
            choices={SKIN_CHOICES}
            value={skin}
            onChange={setSkin}
            ariaLabel="Skin"
            size="compact"
            testId="dev-sema-skin"
          />
        </div>
      </header>

      {view === 'stage' ? (
        <>
          <div className="sx-dev-sema-stage-layout">
            <Island className="sx-dev-sema-stage-island">
              <div className="sx-dev-sema-stage-canvas" data-testid="dev-sema-stage">
                <Sema
                  size={size}
                  variant={variant}
                  skin={skin}
                  expression={expression}
                  interactive={true}
                  followCursor={lookMode === 'cursor'}
                  lookAt={lookMode === 'pad' ? padPoint : null}
                  animationPaused={paused}
                  ariaLabel={`Sema ${variant} ${size}px ${expression}`}
                />
              </div>
              <div className="sx-dev-sema-stage-meta">
                <span>
                  {size} px, {variant}, {expression}
                </span>
              </div>
            </Island>

            <Island className="sx-dev-sema-controls-island">
              <IslandHeader title="Controls" />
              <div className="sx-dev-sema-control-group">
                <span className="sx-dev-sema-label">Variant</span>
                <CapsuleControl
                  choices={VARIANT_CHOICES}
                  value={variant}
                  onChange={setVariant}
                  ariaLabel="Variant"
                  size="compact"
                  testId="dev-sema-variant"
                />
              </div>

              <div className="sx-dev-sema-control-group">
                <label className="sx-dev-sema-label" htmlFor="dev-sema-size-range">
                  Size: {size} px (min {MIN_SEMA_SIZE} px)
                </label>
                <input
                  id="dev-sema-size-range"
                  type="range"
                  min={MIN_SEMA_SIZE}
                  max={240}
                  value={size}
                  onChange={event => setSize(Number(event.currentTarget.value))}
                />
                <div className="sx-dev-sema-chip-row">
                  {PRESET_SIZES.map(preset => (
                    <Button
                      key={preset}
                      size="compact"
                      variant={size === preset ? 'primary' : 'outline'}
                      onClick={() => setSize(preset)}
                    >
                      {preset}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="sx-dev-sema-control-group">
                <span className="sx-dev-sema-label">Expression</span>
                <div className="sx-dev-sema-chip-row">
                  {SEMA_EXPRESSIONS.map(item => (
                    <Button
                      key={item.id}
                      size="compact"
                      variant={expression === item.id ? 'primary' : 'outline'}
                      onClick={() => setExpression(item.id)}
                      testId={`dev-sema-mood-${item.id}`}
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="sx-dev-sema-control-group">
                <span className="sx-dev-sema-label">Look</span>
                <CapsuleControl
                  choices={LOOK_MODE_CHOICES}
                  value={lookMode}
                  onChange={setLookMode}
                  ariaLabel="Look mode"
                  size="compact"
                  testId="dev-sema-look-mode"
                />
                {lookMode === 'pad' && (
                  <div
                    ref={padRef}
                    className="sx-dev-sema-pad"
                    data-testid="dev-sema-look-pad"
                    onPointerDown={event => {
                      padDraggingRef.current = true
                      event.currentTarget.setPointerCapture(event.pointerId)
                      updatePadFromPointer(event.clientX, event.clientY)
                    }}
                    onPointerMove={event => {
                      if (!padDraggingRef.current) return
                      updatePadFromPointer(event.clientX, event.clientY)
                    }}
                    onPointerUp={() => {
                      padDraggingRef.current = false
                    }}
                    onPointerCancel={() => {
                      padDraggingRef.current = false
                    }}
                  >
                    <div
                      className="sx-dev-sema-pad-dot"
                      style={{
                        left: `${(padPoint.x * 0.5 + 0.5) * 100}%`,
                        top: `${(padPoint.y * 0.5 + 0.5) * 100}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="sx-dev-sema-control-group">
                <span className="sx-dev-sema-label">Playback</span>
                <CapsuleControl
                  choices={PLAYBACK_CHOICES}
                  value={paused ? 'paused' : 'live'}
                  onChange={next => setPaused(next === 'paused')}
                  ariaLabel="Playback"
                  size="compact"
                  testId="dev-sema-playback"
                />
              </div>
            </Island>
          </div>

          <Island className="sx-dev-sema-faces-island">
            <IslandHeader title="Face avatar (Profile)" />
            <div className="sx-dev-sema-face-row">
              {FACE_AVATAR_SIZES.map(avatarSize => (
                <div key={avatarSize} className="sx-dev-sema-face-slot">
                  <Sema
                    variant="face"
                    size={avatarSize}
                    skin={skin}
                    expression={expression}
                    interactive={true}
                    followCursor={true}
                    ariaLabel={`${avatarSize} px Sema face avatar`}
                  />
                  <span className="sx-dev-sema-slot-tag">{avatarSize} px</span>
                </div>
              ))}
            </div>
          </Island>
        </>
      ) : (
        <Island className="sx-dev-sema-grid-island" data-testid="bench-grid-island">
          <IslandHeader title="Sizes and expressions" />
          <div className="sx-dev-sema-grid-scroll">
            <table className="sx-dev-sema-grid-table">
              <thead>
                <tr>
                  <th>Expression</th>
                  {GRID_SIZES.map(s => (
                    <th key={s}>{s} px</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SEMA_EXPRESSIONS.map(item => (
                  <tr key={item.id}>
                    <th>{item.label}</th>
                    {GRID_SIZES.map(s => (
                      <td key={s}>
                        <div className="sx-dev-sema-grid-cell">
                          <Sema
                            size={s}
                            skin={skin}
                            expression={item.id}
                            animationPaused={true}
                            followCursor={false}
                            decorative={true}
                          />
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Island>
      )}
    </section>
  )
}
