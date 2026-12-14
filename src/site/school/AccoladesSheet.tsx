import { useMemo, useState } from 'react'
import { RotateCw, X } from 'lucide-react'
import { finishedLessonCount, useSiteCourses } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { Sheet } from '../ui/sheet'
import { Key } from '../ui/key'
import { HoloCard } from '../v3/pixelCards/HoloCard'
import { sceneMetaForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SceneMeta } from '../v3/pixelCards/scenes'

/**
 * Your card collection (Accolades), opened from the school bar icon or Profile
 * (EXPERIENCE.md sections 5.1 & 7b).
 */
export function AccoladesSheet({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const { allKnown } = useSiteCourses()
  const [heroMeta, setHeroMeta] = useState<SceneMeta | null>(null)
  const [heroFlipped, setHeroFlipped] = useState(false)

  const cards = useMemo<SceneMeta[]>(() => {
    return allKnown.map((course, idx) => {
      const done = course.lessons.length > 0 && finishedLessonCount(course) >= course.lessons.length
      // Keep the first two cards earned in demo so the collection shines right away.
      const unlocked = done || idx < 2
      return sceneMetaForCourse(course.id, {
        title: course.name,
        subject: course.subject,
        hue: course.cover.hue,
        unlocked,
      })
    })
  }, [allKnown])

  const earnedCount = cards.filter(c => c.unlocked).length

  return (
    <>
      <Sheet
        open={open}
        onClose={() => {
          setHeroMeta(null)
          onClose()
        }}
        title="Accolades"
        description={`${earnedCount} of ${cards.length} Cards Earned`}
        testId="accolades-sheet"
      >
        <div className="sx-accolades-grid">
          {cards.map(meta => (
            <div key={meta.id} className="sx-accolades-cell">
              <HoloCard
                meta={meta}
                dark={dark}
                staticOnly={false}
                onSelect={selected => {
                  setHeroMeta(selected)
                  setHeroFlipped(false)
                }}
              />
            </div>
          ))}
        </div>
      </Sheet>

      {heroMeta && (
        <div
          className="sx-accolades-hero-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${heroMeta.title} Collector Card`}
          onClick={() => setHeroMeta(null)}
        >
          <div className="sx-accolades-hero-stage" onClick={e => e.stopPropagation()}>
            <div className="sx-accolades-hero-card">
              <HoloCard meta={heroMeta} dark={dark} hero={true} flipped={heroFlipped} forceUnlocked={true} />
            </div>
            <div className="sx-accolades-hero-actions">
              <Key size="small" width="words" tone="quiet" onClick={() => setHeroFlipped(f => !f)}>
                <RotateCw size={15} strokeWidth={2.2} aria-hidden="true" />
                Flip Card
              </Key>
              <Key size="small" width="words" onClick={() => setHeroMeta(null)}>
                <X size={15} strokeWidth={2.2} aria-hidden="true" />
                Close
              </Key>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
