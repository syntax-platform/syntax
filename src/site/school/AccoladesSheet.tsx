import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'wouter'
import { useColorMode } from '../core/theme/colorMode'
import { useSiteCourses, type SiteCourse } from '../courses'
import { Sheet } from '../ui/sheet'
import { StateBlock } from '../ui/state'
import { useStudentState } from '../student/studentStore'
import { markAccoladesSeen } from './AccoladesButton'
import { AccoladeCarousel } from './AccoladeCarousel'
import { AccoladePocketGrid } from './AccoladePocketGrid'
import { readAccoladePockets } from './accoladePockets'
import './accolades.css'

export interface AccoladesSheetProps {
  open: boolean
  onClose: () => void
  onNavigate?: (path: string) => void
  /** Open straight at this course's card. */
  initialCourseId?: string | null
  samplesOverride?: boolean
}

/**
 * Accolades: a card for every course you finish, kept in a pocket for each class or subject. A full
 * sheet on a phone, a dialog on a desk. Nothing is read or drawn until it opens.
 */
export function AccoladesSheet({ open, onClose, ...rest }: AccoladesSheetProps) {
  const [title, setTitle] = useState('Accolades')
  return (
    <Sheet open={open} onClose={onClose} title={title} width="gallery" testId="accolades-sheet">
      <Accolades {...rest} onClose={onClose} onTitle={setTitle} />
    </Sheet>
  )
}

function Accolades({
  onClose,
  onNavigate,
  onTitle,
  initialCourseId = null,
  samplesOverride,
}: Omit<AccoladesSheetProps, 'open'> & { onTitle: (title: string) => void }) {
  const dark = useColorMode().resolved === 'dark'
  const [, setLocation] = useLocation()
  const { allKnown } = useSiteCourses({ samples: samplesOverride })
  const student = useStudentState()
  const { pockets, earned, total } = useMemo(() => readAccoladePockets(allKnown, student), [allKnown, student])

  const [openId, setOpenId] = useState<string | null>(
    () => (initialCourseId && pockets.find(pocket => pocket.courses.some(course => course.id === initialCourseId))?.id) || null,
  )
  const [lastId, setLastId] = useState<string | null>(null)
  const pocket = pockets.find(item => item.id === openId) ?? null

  // Seeing the cards clears the dot on the Accolades button.
  useEffect(() => markAccoladesSeen(earned), [earned])

  const title = pocket?.title ?? 'Accolades'
  useEffect(() => {
    onTitle(title)
    return () => onTitle('Accolades')
  }, [onTitle, title])

  const leaveFor = useCallback(
    (path: string) => {
      onClose()
      if (onNavigate) onNavigate(path)
      else setLocation(path)
    },
    [onClose, onNavigate, setLocation],
  )
  const openCourse = useCallback((course: SiteCourse) => leaveFor(`/course/${encodeURIComponent(course.id)}`), [leaveFor])
  const back = useCallback(() => {
    setLastId(openId)
    setOpenId(null)
  }, [openId])

  if (pockets.length === 0) {
    return (
      <StateBlock
        title="Your First Card Waits Here"
        description="Finish every lesson in a course and you earn its card."
        primaryAction={{ label: 'Open the Library', onClick: () => leaveFor('/library') }}
        testId="accolades-empty"
      />
    )
  }

  if (pocket) return <AccoladeCarousel pocket={pocket} startId={initialCourseId} dark={dark} onBack={back} onOpenCourse={openCourse} />

  return (
    <>
      <div className="sx-acc-summary" data-testid="accolades-summary">
        <span>{earned === 0 ? 'Finish a course to earn its card' : `${earned} of ${total} Earned`}</span>
        <span className="sx-acc-summary-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${total > 0 ? earned / total : 0})` }} />
        </span>
      </div>
      <AccoladePocketGrid pockets={pockets} dark={dark} focusId={lastId} onOpen={next => setOpenId(next.id)} />
    </>
  )
}
