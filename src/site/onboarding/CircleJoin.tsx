import { useEffect, useRef } from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { Check } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { playSound } from '../core/sound'
import { Sema } from '../sema/Sema'
import type { DemoClass, DemoSchool } from '../student/demoData'
import { SchoolCrest } from '../student/TeacherAvatar'
import './circleJoin.css'

/**
 * The circle join (AGREED.md section 1, designer-o.md 2.2): the school's crest grows into a ring
 * that closes around Sema with a soft click. With onDone it moves on by itself (Add a Class);
 * without, it stays, and the screen around it has the key (the end of onboarding).
 */
export function CircleJoin({
  school,
  joinedClass,
  showSema = true,
  onDone,
}: {
  school: DemoSchool
  joinedClass?: DemoClass | null
  showSema?: boolean
  onDone?: () => void
}) {
  const reduced = Boolean(useReducedMotion())
  const doneRef = useRef(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    const clickTimer = window.setTimeout(() => {
      playSound('correct')
    }, reduced ? 0 : 480)

    const finishTimer = window.setTimeout(() => {
      if (doneRef.current || !onDoneRef.current) return
      doneRef.current = true
      onDoneRef.current()
    }, reduced ? 420 : 1450)

    return () => {
      window.clearTimeout(clickTimer)
      window.clearTimeout(finishTimer)
    }
  }, [reduced, school.id])

  const pair = COURSE_HUE_LINE_COLORS[school.colour]
  const clsPair = joinedClass ? COURSE_HUE_LINE_COLORS[joinedClass.colour] : null

  return (
    <div
      className={`sx-cj-stage${onDone ? ' is-moving-on' : ''}`}
      data-testid="onboarding-circle-join"
      style={{
        ['--cj-light' as string]: pair.light,
        ['--cj-dark' as string]: pair.dark,
      }}
      onClick={() => {
        if (doneRef.current || !onDoneRef.current) return
        doneRef.current = true
        onDoneRef.current()
      }}
    >
      <div className="sx-cj-orbit">
        <svg className="sx-cj-ring-svg" viewBox="0 0 220 220" aria-hidden="true">
          <circle cx="110" cy="110" r="94" className="sx-cj-ring-track" />
          <m.circle
            cx="110"
            cy="110"
            r="94"
            className="sx-cj-ring-arc"
            initial={reduced ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        <m.div
          className="sx-cj-crest-badge"
          initial={reduced ? { scale: 1, y: 0 } : { scale: 1.45, y: 44 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.54, ease: [0.22, 1, 0.36, 1] }}
        >
          <SchoolCrest school={school} size={32} />
        </m.div>

        <m.div
          className="sx-cj-sema"
          initial={false}
          animate={{ scale: [0.88, 1.08, 1] }}
          transition={{ duration: reduced ? 0 : 0.65, delay: reduced ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
        >
          {showSema ? (
            <Sema
              variant="full"
              size={132}
              state="celebrate"
              expression="excited"
              shape="classic"
              skin="blueberry"
              showTail={true}
              interactive={false}
              followCursor={false}
              animationPaused={reduced}
              decorative={true}
            />
          ) : (
            <SchoolCrest school={school} size={68} />
          )}
        </m.div>
      </div>

      <m.div
        className="sx-cj-words"
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.34, delay: reduced ? 0 : 0.22 }}
      >
        <div className="sx-cj-title-row">
          <h2 className="sx-cj-title">{school.name}</h2>
          <span className="sx-cj-check" aria-label="Official School">
            <Check size={14} strokeWidth={3} aria-hidden="true" />
          </span>
        </div>

        {joinedClass && clsPair && (
          <m.div
            className="sx-cj-class-stamp"
            style={{
              ['--cls-light' as string]: clsPair.light,
              ['--cls-dark' as string]: clsPair.dark,
            }}
            initial={false}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.36, delay: reduced ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="sx-cj-class-dot" aria-hidden="true" />
            <span>{joinedClass.name}</span>
            <span className="sx-cj-class-code">{joinedClass.code}</span>
          </m.div>
        )}
      </m.div>
    </div>
  )
}
