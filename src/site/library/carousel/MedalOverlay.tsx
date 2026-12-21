// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Overlays/MedalOverlay.cs (focused overlay, click/Esc dismiss, queue semantics)
//   vendor/osu/osu/osu.Game/Overlays/MedalAnimation.cs (backdrop flash, expanding horizontal strips,
//   rotating glow disc, elastic/OutQuint pop-in choreography)
// Adapted for Syntax: instead of an osu! medal sprite, presents Syntax's two-sided completion card (HoloCard)
// with interactive 3D tilt and click-to-flip, honoring prefers-reduced-motion and sound off.

import { RotateCw, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isOfficial, type SiteCourse } from '../../courses'
import { useShownTheme } from '../../core/theme/colorMode'
import { playLessonSound } from '../../lesson/screen/sound'
import { HoloCard } from '../../pixelCards/HoloCard'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import { Sheet } from '../../ui/sheet'
import { usePhone, usePrefersReducedMotion } from '../../ui/useMedia'
import './medal-overlay.css'

export interface MedalOverlayProps {
  course: SiteCourse
  open: boolean
  soundOn?: boolean
  foil?: boolean
  /** Label for the primary dismiss button (e.g. "Back to Library" on unlock, "Done" when re-viewing). */
  actionLabel?: string
  /** Whether this is a fresh unlock celebration vs re-viewing an already-earned card. */
  celebrating?: boolean
  onClose: () => void
}

function formatEarnedDate(timestamp: number | null): string | null {
  if (!timestamp) return null
  try {
    return `Earned ${new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(timestamp))}`
  } catch {
    return null
  }
}

export function MedalOverlay({
  course,
  open,
  soundOn = true,
  foil = false,
  actionLabel = 'Back to Library',
  celebrating = true,
  onClose,
}: MedalOverlayProps) {
  const dark = useShownTheme() === 'dark'
  const phone = usePhone()
  const reduced = usePrefersReducedMotion()
  const [flipped, setFlipped] = useState(false)

  useEffect(() => {
    if (!open) return
    setFlipped(false)
    if (celebrating && soundOn) playLessonSound('finish', true)
  }, [open, celebrating, soundOn])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const facts = course.doc.facts ?? []
  const earnedDate = formatEarnedDate(course.progress.finishedAt ?? Date.now())
  const official = isOfficial(course)

  const cardContent = (
    <>
      <header className="osu-medal-header">
        <span className="osu-medal-kicker">
          {celebrating ? (foil ? 'Foil Card Unlocked' : 'Course Complete') : foil ? 'Foil Card' : 'Earned Card'}
        </span>
        <h2 className="osu-medal-title">{course.name}</h2>
        <p className="osu-medal-subtitle">
          {celebrating ? 'You finished every lesson. Tap the card to turn it over.' : 'Tap the card to inspect both sides.'}
        </p>
      </header>

      <div className="osu-medal-card-wrap">
        <HoloCard
          scene={sceneForLesson(course.id, course.cover.art)}
          title={course.name}
          subject={course.subject ?? 'Course'}
          hue={course.cover.hue}
          dark={dark}
          facts={facts}
          earnedDate={earnedDate}
          official={official}
          foil={foil}
          hero
          flipped={flipped}
          onClick={() => setFlipped(prev => !prev)}
        />
      </div>

      <div className="osu-medal-actions">
        <button
          type="button"
          className="osu-medal-flip sx-pressable"
          onClick={() => setFlipped(prev => !prev)}
          data-testid="medal-flip"
        >
          <RotateCw size={15} strokeWidth={2.2} aria-hidden="true" />
          {flipped ? 'Show Front' : 'Flip Card'}
        </button>
        <button
          type="button"
          className="osu-medal-done sx-pressable"
          onClick={onClose}
          data-testid="medal-dismiss"
        >
          {actionLabel}
        </button>
      </div>
    </>
  )

  if (phone) {
    return (
      <Sheet open={open} onClose={onClose} title={course.name} testId="medal-overlay">
        <div className="osu-medal-phone-sheet">{cardContent}</div>
      </Sheet>
    )
  }

  return (
    <div
      className="osu-medal-overlay"
      data-celebrating={celebrating || undefined}
      data-reduced={reduced || undefined}
      role="dialog"
      aria-modal="true"
      aria-label={celebrating ? `Course complete: ${course.name}` : `${course.name} card`}
      data-testid="medal-overlay"
      onClick={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="osu-medal-backdrop" aria-hidden="true" onClick={onClose} />
      {celebrating && <div className="osu-medal-flash" aria-hidden="true" />}

      {/* MedalAnimation: rotating radial glow disc and expanding horizontal accent strips */}
      <div className="osu-medal-stage" aria-hidden="true">
        <div className="osu-medal-outer-spin" />
        <div className="osu-medal-strips">
          <span className="osu-medal-strip osu-medal-strip-left" />
          <span className="osu-medal-strip osu-medal-strip-right" />
        </div>
      </div>

      <div className="osu-medal-content">
        <button type="button" className="osu-medal-close" onClick={onClose} aria-label="Close">
          <X size={18} strokeWidth={2.25} aria-hidden="true" />
        </button>
        {cardContent}
      </div>
    </div>
  )
}
