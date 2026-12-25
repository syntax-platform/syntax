// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE; the commits are in THIRD-PARTY-NOTICES.md):
//   osu.Game/Overlays/MedalOverlay.cs (focused overlay, click/Esc dismiss, queue semantics)
//   osu.Game/Overlays/MedalAnimation.cs (backdrop flash, expanding horizontal strips,
//   rotating glow disc, elastic/OutQuint pop-in choreography)
// Adapted for Syntax: instead of an osu! medal sprite, presents Syntax's two-sided completion card (HoloCard)
// with interactive 3D tilt and click-to-flip, honoring prefers-reduced-motion and sound off.

import { useEscape } from '../../core/escape'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { isOfficial, type SiteCourse } from '../../courses'
import { useShownTheme } from '../../core/theme/colorMode'
import { playLessonSound } from '../../lesson/screen/sound'
import { HoloCard } from '../../pixelCards/HoloCard'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import { Key } from '../../ui/key'
import { Sheet } from '../../ui/sheet'
import { usePhone, usePrefersReducedMotion } from '../../ui/useMedia'
import './medalOverlay.css'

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

  useEscape(open, onClose)

  if (!open) return null

  const facts = course.doc.facts ?? []
  const earnedDate = formatEarnedDate(course.progress.finishedAt ?? Date.now())
  const official = isOfficial(course)

  const title = celebrating ? 'You Earned a Card' : 'Your Card'
  const card = (
    <div className="sx-medal-card-wrap">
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
  )
  const keys = (
    <>
      <Key tone="quiet" size={phone ? 'big' : 'small'} width={phone ? 'full' : 'words'} onClick={() => setFlipped(prev => !prev)} data-testid="medal-flip">Turn Over</Key>
      <Key tone={phone ? 'ink' : 'white'} size={phone ? 'big' : 'small'} width={phone ? 'full' : 'words'} onClick={onClose} data-testid="medal-dismiss">{actionLabel}</Key>
    </>
  )

  if (phone) {
    return (
      <Sheet open={open} onClose={onClose} title={title} testId="medal-overlay" footer={keys}>
        <div className="sx-medal-phone">{card}</div>
      </Sheet>
    )
  }

  // Over the whole window, above the bar of the page that opened it.
  return createPortal(
    <div
      ref={node => { if (node && !node.contains(document.activeElement)) node.focus({ preventScroll: true }) }}
      tabIndex={-1}
      className="sx-medal-overlay"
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
      <div className="sx-medal-backdrop" aria-hidden="true" onClick={onClose} />
      {celebrating && <div className="sx-medal-flash" aria-hidden="true" />}
      <div className="sx-medal-content">
        <button type="button" className="sx-medal-close" onClick={onClose} aria-label="Close">
          <X size={18} strokeWidth={2.25} aria-hidden="true" />
        </button>
        <h2 className="sx-medal-title">{title}</h2>
        {card}
        <div className="sx-medal-actions">{keys}</div>
      </div>
    </div>,
    document.body,
  )
}
