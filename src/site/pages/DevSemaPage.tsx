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
import { SEMA_EXPRESSIONS, SEMA_TAILS, type SemaShapeName } from '../sema/bloub'
import { SEMA_SITES } from '../sema/semaSizes'
import type { ColorModePreference } from '../theme/colorMode'
import { Button } from '../ui/action'
import { Island, IslandHeader } from '../ui/island'
import './devSema.css'

export interface DevSemaPageProps {
  colorMode?: ColorModePreference
  onChangeColorMode?: (next: ColorModePreference) => void
}

type BenchView = 'stage' | 'grid' | 'heads' | 'gallery'
type GalleryMode = 'sizes' | 'moods'
type LookMode = 'cursor' | 'pad'

const VIEW_CHOICES: readonly CapsuleChoice<BenchView>[] = [
  { value: 'stage', label: 'Stage' },
  { value: 'grid', label: 'Grid' },
  { value: 'heads', label: 'Heads and tails' },
  { value: 'gallery', label: 'Gallery' },
]

const GALLERY_MODE_CHOICES: readonly CapsuleChoice<GalleryMode>[] = [
  { value: 'sizes', label: 'Shapes by size' },
  { value: 'moods', label: 'Expressions by shape' },
]

/** All ten head shapes, as the renderer knows them (the same ten Settings offers). */
const ALL_HEAD_SHAPES: readonly { id: SemaShapeName; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'circle', label: 'Circle' },
  { id: 'jenson', label: 'Jenson Star' },
  { id: 'squircle', label: 'Squircle' },
  { id: 'pebble', label: 'Pebble' },
  { id: 'capsule', label: 'Capsule' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'droplet', label: 'Droplet' },
]
const HEADS_SIZES = [64, 88, 128] as const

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
  const [headsSize, setHeadsSize] = useState<number>(88)
  const [galleryMode, setGalleryMode] = useState<GalleryMode>('sizes')
  const [gallerySite, setGallerySite] = useState<number>(SEMA_SITES.findIndex(site => site.size === 88))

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
            size="small"
            testId="dev-sema-view"
          />
          <CapsuleControl
            choices={THEME_CHOICES}
            value={activeTheme}
            onChange={handleThemeChange}
            ariaLabel="Theme"
            size="small"
            testId="dev-sema-theme"
          />
          <CapsuleControl
            choices={SKIN_CHOICES}
            value={skin}
            onChange={setSkin}
            ariaLabel="Skin"
            size="small"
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
                  size="small"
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
                      data-testid={`dev-sema-mood-${item.id}`}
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
                  size="small"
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
                  size="small"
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
      ) : view === 'gallery' ? (
        <Island className="sx-dev-sema-grid-island" data-testid="bench-gallery-island">
          <IslandHeader title="Every head, size and expression" />
          <p className="sx-dev-sema-lead">
            Each Sema is drawn once, settled, at the size and variant it has where it appears on the site. The face must sit
            whole inside every head with a pixel to spare.
          </p>
          <div className="sx-dev-sema-heads-controls">
            <CapsuleControl
              choices={GALLERY_MODE_CHOICES}
              value={galleryMode}
              onChange={setGalleryMode}
              ariaLabel="Gallery layout"
              size="small"
              testId="dev-sema-gallery-mode"
            />
          </div>
          {galleryMode === 'sizes' ? (
            <div className="sx-dev-sema-chip-row">
              {SEMA_EXPRESSIONS.map(item => (
                <Button
                  key={item.id}
                  size="compact"
                  variant={expression === item.id ? 'primary' : 'outline'}
                  onClick={() => setExpression(item.id)}
                  data-testid={`dev-sema-gallery-mood-${item.id}`}
                >
                  {item.label}
                </Button>
              ))}
            </div>
          ) : (
            <div className="sx-dev-sema-chip-row">
              {SEMA_SITES.map((site, index) => (
                <Button
                  key={`${site.size}-${site.variant}`}
                  size="compact"
                  variant={gallerySite === index ? 'primary' : 'outline'}
                  onClick={() => setGallerySite(index)}
                  data-testid={`dev-sema-gallery-size-${site.size}-${site.variant}`}
                >
                  {site.size} {site.variant}
                </Button>
              ))}
            </div>
          )}
          <div className="sx-dev-sema-grid-scroll">
            {galleryMode === 'sizes' ? (
              <table className="sx-dev-sema-grid-table" data-testid="dev-sema-gallery-table">
                <thead>
                  <tr>
                    <th>Head</th>
                    {SEMA_SITES.map(site => (
                      <th key={`${site.size}-${site.variant}`} title={site.name}>
                        {site.size} {site.variant}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ALL_HEAD_SHAPES.map(head => (
                    <tr key={head.id}>
                      <th>{head.label}</th>
                      {SEMA_SITES.map(site => (
                        <td key={`${site.size}-${site.variant}`}>
                          <div className="sx-dev-sema-grid-cell">
                            <Sema
                              key={`${head.id}-${expression}`}
                              size={site.size}
                              variant={site.variant}
                              edge={site.edge}
                              skin={skin}
                              shape={head.id}
                              expression={expression}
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
            ) : (
              <table className="sx-dev-sema-grid-table" data-testid="dev-sema-gallery-table">
                <thead>
                  <tr>
                    <th>Expression</th>
                    {ALL_HEAD_SHAPES.map(head => (
                      <th key={head.id}>{head.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SEMA_EXPRESSIONS.map(item => (
                    <tr key={item.id}>
                      <th>{item.label}</th>
                      {ALL_HEAD_SHAPES.map(head => {
                        const site = SEMA_SITES[gallerySite] ?? SEMA_SITES[0]!
                        return (
                          <td key={head.id}>
                            <div className="sx-dev-sema-grid-cell">
                              <Sema
                                key={`${site.size}-${site.variant}`}
                                size={site.size}
                                variant={site.variant}
                                edge={site.edge}
                                skin={skin}
                                shape={head.id}
                                expression={item.id}
                                animationPaused={true}
                                followCursor={false}
                                decorative={true}
                              />
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Island>
      ) : view === 'heads' ? (
        <Island className="sx-dev-sema-grid-island" data-testid="bench-heads-island">
          <IslandHeader title="Every head shape with every tail" />
          <div className="sx-dev-sema-heads-controls">
            <CapsuleControl
              choices={SEMA_EXPRESSIONS.slice(0, 8).map(item => ({ value: item.id, label: item.label }))}
              value={SEMA_EXPRESSIONS.slice(0, 8).some(item => item.id === expression) ? expression : 'neutral'}
              onChange={setExpression}
              ariaLabel="Expression"
              size="small"
              testId="dev-sema-heads-expression"
            />
            <CapsuleControl
              choices={HEADS_SIZES.map(n => ({ value: String(n), label: `${n} px` }))}
              value={String(headsSize)}
              onChange={next => setHeadsSize(Number(next))}
              ariaLabel="Size"
              size="small"
              testId="dev-sema-heads-size"
            />
            <CapsuleControl
              choices={PLAYBACK_CHOICES}
              value={paused ? 'paused' : 'live'}
              onChange={next => setPaused(next === 'paused')}
              ariaLabel="Playback"
              size="small"
              testId="dev-sema-heads-playback"
            />
          </div>
          <div className="sx-dev-sema-grid-scroll">
            <table className="sx-dev-sema-grid-table" data-testid="dev-sema-heads-table">
              <thead>
                <tr>
                  <th>Head</th>
                  {SEMA_TAILS.map(t => (
                    <th key={t.id}>{t.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ALL_HEAD_SHAPES.map(head => (
                  <tr key={head.id}>
                    <th>{head.label}</th>
                    {SEMA_TAILS.map(t => (
                      <td key={t.id}>
                        <div className="sx-dev-sema-grid-cell" data-testid={`dev-sema-head-${head.id}-${t.id}`}>
                          <Sema
                            size={headsSize}
                            skin={skin}
                            shape={head.id}
                            tail={t.id}
                            expression={expression}
                            interactive={true}
                            followCursor={!paused}
                            animationPaused={paused}
                            ariaLabel={`${head.label} head with the ${t.label} tail`}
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
