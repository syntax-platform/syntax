import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react'
import { ChevronLeft, ChevronRight, Layers, Sparkles } from 'lucide-react'
import { Key } from '../../ui/key'
import { HUE_BASE_HEX } from './engine/palette'
import type { SceneMeta } from './engine/scenes'
import { HoloCard, HoloCardPopover } from './HoloCard'
import { useSiteDarkTheme } from './earnedCards'
import './earnedCards.css'

function wrapIndex(i: number, len: number): number {
  return ((i % len) + len) % len
}

function circularOffset(idx: number, active: number, len: number): number {
  let d = idx - active
  while (d > len / 2) d -= len
  while (d < -len / 2) d += len
  return d
}

export interface EarnedCardsCarouselProps {
  cards: readonly SceneMeta[]
  onOpenCollection: () => void
  compact?: boolean
}

/**
 * Interactive pocket carousel showcasing collector cards earned by finishing courses.
 * Collector cards are strictly accolades: tapping the front card opens the 3D HoloCardPopover
 * to tilt and flip it, never a lesson. A compact 3D icon leads to the full collection on Profile.
 */
export function EarnedCardsCarousel({
  cards,
  onOpenCollection,
  compact = false,
}: EarnedCardsCarouselProps) {
  const dark = useSiteDarkTheme()
  const [activeIdx, setActiveIdx] = useState(0)
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const [dragDx, setDragDx] = useState(0)
  const [heroCard, setHeroCard] = useState<{ meta: SceneMeta; rect: DOMRect } | null>(null)

  const touchStartRef = useRef<{ x: number; y: number; lockedAxis: 'x' | 'y' | null } | null>(null)
  const wheelCoolRef = useRef<number>(0)

  const count = cards.length
  const safeActive = count > 0 ? activeIdx % count : 0
  const activeCard = cards[safeActive]

  useEffect(() => {
    if (count > 0 && activeIdx >= count) {
      setActiveIdx(0)
    }
  }, [count, activeIdx])

  if (count === 0 || !activeCard) {
    return null
  }

  const colorPair = HUE_BASE_HEX[activeCard.defaultHue]
  const stepCarousel = (delta: number) => {
    setActiveIdx(i => wrapIndex(i + delta, count))
  }

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0]
    if (!t) return
    touchStartRef.current = { x: t.clientX, y: t.clientY, lockedAxis: null }
  }

  const onTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    const t = e.touches[0]
    if (!start || !t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (!start.lockedAxis && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) {
      start.lockedAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }
    if (start.lockedAxis === 'x') {
      setDragDx(Math.max(-110, Math.min(110, dx)))
    }
  }

  const onTouchEnd = () => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (start?.lockedAxis === 'x') {
      if (dragDx <= -28) stepCarousel(1)
      else if (dragDx >= 28) stepCarousel(-1)
    }
    setDragDx(0)
  }

  const onFanWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (count < 2) return
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 10) return
    const now = performance.now()
    if (now - wheelCoolRef.current < 240) return
    wheelCoolRef.current = now
    stepCarousel(e.deltaX > 0 ? 1 : -1)
  }

  const onFanKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (count < 2) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      stepCarousel(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      stepCarousel(-1)
    }
  }

  const dragShift = dragDx / 90

  return (
    <section
      className={`sx-ec-shelf${compact ? ' is-compact' : ''}`}
      aria-label="Earned Cards"
      data-testid="earned-cards-carousel"
      style={
        {
          ['--ec-l' as string]: colorPair.light,
          ['--ec-d' as string]: colorPair.dark,
        } as CSSProperties
      }
    >
      <div className="sx-ec-info">
        <div className="sx-ec-kicker">
          <Sparkles size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>Earned Accolades</span>
        </div>
        <h2 className="sx-ec-title">{activeCard.title}</h2>
        <p className="sx-ec-sub">
          {activeCard.earnedDate} · Tap the front card to inspect and flip it. Courses open from their tiles below.
        </p>

        <div className="sx-ec-actions">
          {count > 1 && (
            <div className="sx-ec-step-group" role="group" aria-label="Browse Earned Cards">
              <button
                type="button"
                className="sx-key-tool sx-ec-step-btn"
                aria-label="Previous Card"
                data-testid="earned-cards-prev"
                onClick={() => stepCarousel(-1)}
              >
                <span>
                  <ChevronLeft size={18} strokeWidth={2.4} aria-hidden="true" />
                </span>
              </button>
              <button
                type="button"
                className="sx-key-tool sx-ec-step-btn"
                aria-label="Next Card"
                data-testid="earned-cards-next"
                onClick={() => stepCarousel(1)}
              >
                <span>
                  <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
                </span>
              </button>
            </div>
          )}

          <Key
            size="small"
            width="words"
            tone="quiet"
            data-testid="earned-cards-collection-link"
            onClick={onOpenCollection}
          >
            <Layers size={16} strokeWidth={2.2} aria-hidden="true" />
            <span>Card Collection</span>
          </Key>
        </div>
      </div>

      <div className="sx-ec-pocket">
        <div className="sx-ec-pocket-back" aria-hidden="true">
          <div className="sx-ec-pocket-rim" />
        </div>

        <div
          className="sx-ec-pocket-clip"
          tabIndex={0}
          aria-label="Earned collector cards carousel. Use Left and Right arrows or swipe to browse."
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onWheel={onFanWheel}
          onKeyDown={onFanKeyDown}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <div className="sx-ec-fan">
            {cards.map((meta, idx) => {
              const rawOff = circularOffset(idx, safeActive, count)
              const effOff = rawOff + dragShift
              const absRaw = Math.abs(rawOff)
              const isFront = rawOff === 0
              const isSide = absRaw === 1
              const isBack = absRaw >= 2
              const isHovered = hoveredIdx === idx

              const xBase = isBack ? effOff * 16 : effOff * 62
              const xHover = isHovered && isSide ? Math.sign(rawOff) * 8 : 0
              const x = xBase + xHover
              const baseY = isFront ? -14 : isSide ? 0 : 18
              const hoverLift = isHovered ? (isFront ? -16 : -20) : 0
              const y = baseY + hoverLift + Math.abs(dragShift) * (isFront ? 5 : -3)
              const rotZ = isBack ? 0 : effOff * 5.4 + (isHovered && isSide ? -Math.sign(rawOff) * 2.2 : 0)
              const rotX = isHovered ? -6 : 0
              const rotY = isHovered ? (isSide ? -Math.sign(rawOff) * 7 : 0) : 0
              const scale = isFront ? (isHovered ? 1.04 : 1) : isSide ? (isHovered ? 0.98 : 0.92) : 0.84
              const opacity = isBack ? 0.54 : 1
              const zIndex = isFront ? 9 : isSide ? (isHovered ? 8 : 5 + (rawOff > 0 ? 1 : 0)) : 2

              return (
                <div
                  key={meta.id}
                  className={`sx-ec-fan-card${isFront ? ' is-front' : isSide ? ' is-side' : ' is-back'}`}
                  data-testid={`earned-card-${meta.id}`}
                  style={{
                    transform: `perspective(720px) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale})`,
                    opacity,
                    zIndex,
                    transition: dragDx !== 0 ? 'none' : undefined,
                  }}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={e => {
                    e.stopPropagation()
                    if (!isFront) {
                      setActiveIdx(idx)
                      return
                    }
                    const cardNode = e.currentTarget.querySelector('.hc-shell') ?? e.currentTarget
                    setHeroCard({ meta, rect: cardNode.getBoundingClientRect() })
                  }}
                >
                  <HoloCard
                    meta={meta}
                    dark={dark}
                    forceUnlocked={true}
                    compact
                    staticOnly={!isFront}
                    maxTilt={0}
                  />
                </div>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          className="sx-ec-pocket-lip"
          onClick={onOpenCollection}
          aria-label="Open Full Card Collection on Profile"
          data-testid="earned-cards-pocket-lip"
        >
          <span className="sx-ec-pocket-lip-rim" aria-hidden="true" />
          <span className="sx-ec-pocket-lip-row">
            <span className="sx-ec-pocket-label">Earned Cards</span>
            <span className="sx-ec-pips" aria-hidden="true">
              {cards.map((c, idx) => (
                <span
                  key={c.id}
                  className={`sx-ec-pip${idx === safeActive ? ' is-active' : ''}`}
                />
              ))}
            </span>
          </span>
        </button>
      </div>

      {heroCard && (
        <HoloCardPopover
          meta={heroCard.meta}
          originRect={heroCard.rect}
          dark={dark}
          slow={false}
          onClose={() => setHeroCard(null)}
        />
      )}
    </section>
  )
}
