import { useEffect, useRef } from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { playSound } from '../core/sound'
import { Sema } from '../sema/Sema'
import type { DemoSchool } from '../v3/demoData'
import { SchoolCrest } from '../v3/TeacherAvatar'

/**
 * The circle join (EXPERIENCE.md section 4.1, step 3):
 * the school's mark grows into a ring that closes around Sema with a soft click,
 * then advances cleanly.
 */
export function CircleJoin({
  school,
  showSema = true,
  onDone,
}: {
  school: DemoSchool
  showSema?: boolean
  onDone: () => void
}) {
  const reduced = Boolean(useReducedMotion())
  const doneRef = useRef(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  useEffect(() => {
    const clickTimer = window.setTimeout(() => {
      playSound('correct')
    }, reduced ? 0 : 540)

    const finishTimer = window.setTimeout(() => {
      if (doneRef.current) return
      doneRef.current = true
      onDoneRef.current()
    }, reduced ? 420 : 2100)

    return () => {
      window.clearTimeout(clickTimer)
      window.clearTimeout(finishTimer)
    }
  }, [reduced, school.id])

  const pair = COURSE_HUE_LINE_COLORS[school.colour]

  return (
    <div
      className="sx-cj-stage"
      data-testid="onboarding-circle-join"
      style={{
        ['--cj-light' as string]: pair.light,
        ['--cj-dark' as string]: pair.dark,
      }}
      onClick={() => {
        if (doneRef.current) return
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
            transition={{ duration: reduced ? 0 : 0.72, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        <m.div
          className="sx-cj-crest-badge"
          initial={reduced ? { scale: 1, y: 0 } : { scale: 1.5, y: 48, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.62, ease: [0.22, 1, 0.36, 1] }}
        >
          <SchoolCrest school={school} size={28} />
        </m.div>

        <m.div
          className="sx-cj-sema"
          initial={reduced ? false : { scale: 0.88 }}
          animate={{ scale: [0.88, 1.08, 1] }}
          transition={{ duration: reduced ? 0 : 0.72, delay: reduced ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {showSema ? (
            <Sema
              variant="full"
              size={136}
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
        initial={reduced ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.38, delay: reduced ? 0 : 0.28 }}
      >
        <p className="sx-ob-kicker">Joining School</p>
        <h2 className="sx-ob-title">{school.name}</h2>
        <p className="sx-ob-sub">{school.town}</p>
      </m.div>
    </div>
  )
}
