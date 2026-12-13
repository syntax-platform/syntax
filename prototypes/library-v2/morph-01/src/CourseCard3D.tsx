import { useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { motion, useMotionTemplate, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { Check, Pin, RotateCw, Sparkles } from 'lucide-react'
import {
  getCourseProgressState,
  type ProtoClass,
  type ProtoCourse,
} from './data'
import { PixelCoverScene, PixelEmblem, PixelFinishedSeal } from './pixelArt'

export interface CourseCard3DProps {
  course: ProtoCourse
  courseClass: ProtoClass | null
  dark: boolean
  showClassLabel?: boolean
  onTogglePin: (courseId: string) => void
  onCompleteDemo: (courseId: string) => void
  onOpenCourse: (course: ProtoCourse) => void
}

const TILT_SPRING = { stiffness: 320, damping: 28, mass: 0.7 }
const FLIP_SPRING = { stiffness: 260, damping: 26, mass: 0.9 }
const LAYOUT_SPRING = { type: 'spring' as const, stiffness: 330, damping: 32, mass: 0.9 }

export function CourseCard3D({
  course,
  courseClass,
  dark,
  showClassLabel = false,
  onTogglePin,
  onCompleteDemo,
  onOpenCourse,
}: CourseCard3DProps) {
  const reduced = useReducedMotion() ?? false
  const [flipped, setFlipped] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [pressed, setPressed] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)

  const state = getCourseProgressState(course)
  const isFinished = state === 'finished'
  const isInProgress = state === 'in-progress'
  const pct =
    course.totalLessons > 0
      ? Math.round((course.completedLessons / course.totalLessons) * 100)
      : 0

  // Normalized pointer coordinates (-0.5..0.5)
  const px = useSpring(0, TILT_SPRING)
  const py = useSpring(0, TILT_SPRING)
  const glareOpacity = useSpring(0, { stiffness: 260, damping: 28 })

  const rotateX = useTransform(py, [-0.5, 0.5], [8.5, -8.5])
  const rotateY = useTransform(px, [-0.5, 0.5], [-9.5, 9.5])

  // Specular glare + holographic foil coordinates follow pointer smoothly
  const glareX = useTransform(px, [-0.5, 0.5], [15, 85])
  const glareY = useTransform(py, [-0.5, 0.5], [15, 85])
  const holoPos = useTransform(px, [-0.5, 0.5], [0, 100])
  const holoAngle = useTransform(px, [-0.5, 0.5], [108, 148])

  const glareBg = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.44) 0%, rgba(255,255,255,0.12) 32%, transparent 66%)`
  const holoBg = useMotionTemplate`linear-gradient(${holoAngle}deg, transparent 8%, rgba(255, 118, 178, 0.24) 24%, rgba(255, 224, 122, 0.26) 38%, rgba(114, 240, 198, 0.26) 52%, rgba(124, 174, 255, 0.28) 66%, rgba(196, 144, 255, 0.24) 80%, transparent 94%)`
  const holoBgPos = useMotionTemplate`${holoPos}% 50%`

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduced || flipped || e.pointerType !== 'mouse') return
    const rect = cardRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return
    const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5))
    const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5))
    px.set(nx)
    py.set(ny)
    glareOpacity.set(1)
  }

  const handlePointerLeave = () => {
    setHovered(false)
    setPressed(false)
    px.set(0)
    py.set(0)
    glareOpacity.set(0)
  }

  const handleFlipToggle = (e: MouseEvent) => {
    e.stopPropagation()
    px.set(0)
    py.set(0)
    glareOpacity.set(0)
    setFlipped(prev => !prev)
  }

  const metaParts: string[] = []
  if (course.singleAssignment) {
    metaParts.push(course.singleAssignment.dueLabel)
  } else if (isFinished) {
    metaParts.push(course.earnedDate ?? 'Finished')
  } else if (isInProgress) {
    metaParts.push(`${course.completedLessons} of ${course.totalLessons} Lessons`)
  } else {
    metaParts.push(`${course.totalLessons} Lessons`)
  }
  if (showClassLabel && courseClass) {
    metaParts.push(courseClass.name)
  }

  return (
    <motion.li
      layout={!reduced}
      layoutId={`course-card-${course.id}`}
      initial={reduced ? false : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{
        layout: LAYOUT_SPRING,
        opacity: { duration: 0.18 },
        scale: { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] },
      }}
      className="pv-card-slot"
    >
      <div
        ref={cardRef}
        className={`pv-card-stage${isFinished ? ' is-finished' : ''}${hovered ? ' is-hovered' : ''}${pressed ? ' is-pressed' : ''}${flipped ? ' is-flipped' : ''}`}
        onPointerEnter={() => setHovered(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <motion.div
          className="pv-card-tilt-wrap"
          style={
            reduced
              ? undefined
              : {
                  rotateX: flipped ? 0 : rotateX,
                  rotateY: flipped ? 0 : rotateY,
                  transformStyle: 'preserve-3d',
                }
          }
          animate={{
            scale: pressed && !flipped ? 0.975 : hovered && !flipped ? 1.015 : 1,
          }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        >
          <motion.div
            className="pv-card-flipper"
            animate={{ rotateY: flipped ? 180 : 0 }}
            transition={reduced ? { duration: 0.01 } : FLIP_SPRING}
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* ================= FRONT FACE ================= */}
            <div
              className={`pv-card-face pv-card-front sx-lib-hue-${course.hue}`}
              onPointerDown={() => setPressed(true)}
              onPointerUp={() => setPressed(false)}
              onClick={() => {
                if (!flipped) onOpenCourse(course)
              }}
              role="button"
              tabIndex={flipped ? -1 : 0}
              aria-label={`${course.name}, ${metaParts.join(', ')}`}
              onKeyDown={e => {
                if (e.key === 'f' || e.key === 'F') {
                  e.preventDefault()
                  setFlipped(true)
                } else if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onOpenCourse(course)
                }
              }}
            >
              <div className={`pv-cover${isFinished ? ' is-shiny' : ''}`}>
                <PixelCoverScene
                  scene={course.scene}
                  hue={course.hue}
                  dark={dark}
                  finished={isFinished}
                />

                {/* Tactile specular tilt glare */}
                {!reduced && (
                  <motion.div
                    className="pv-cover-glare"
                    aria-hidden="true"
                    style={{ background: glareBg, opacity: glareOpacity }}
                  />
                )}

                {/* Iridescent holographic foil layer on finished cards */}
                {isFinished && (
                  <motion.div
                    className="pv-cover-foil"
                    aria-hidden="true"
                    style={
                      reduced
                        ? undefined
                        : {
                            backgroundImage: holoBg,
                            backgroundPosition: holoBgPos,
                          }
                    }
                  />
                )}

                {/* Top-left badges: Pin and Assignment mark */}
                <div className="pv-cover-top-left">
                  {course.pinned && (
                    <span className="pv-badge pv-badge-pin" title="Pinned">
                      <Pin size={11} strokeWidth={2.3} aria-hidden="true" />
                    </span>
                  )}
                  {course.singleAssignment && (
                    <span className="pv-badge pv-badge-work">Class Work</span>
                  )}
                </div>

                {/* Top-right: Earned pixel star seal or Flip trigger */}
                <div className="pv-cover-top-right">
                  {isFinished && (
                    <span className="pv-earned-seal" title="Earned Card">
                      <PixelFinishedSeal hue={course.hue} dark={dark} />
                    </span>
                  )}
                  <button
                    type="button"
                    className="pv-flip-btn"
                    aria-label={`Flip ${course.name}`}
                    title="Flip Card"
                    onClick={handleFlipToggle}
                    onPointerDown={e => e.stopPropagation()}
                  >
                    <RotateCw size={13} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </div>

                {/* Bottom frosted progress plate for in-progress & finished */}
                {(isInProgress || isFinished) && (
                  <div className="pv-prog-plate" aria-hidden="true">
                    <div className="pv-prog-track">
                      <span
                        className="pv-prog-fill"
                        style={{ transform: `scaleX(${Math.max(0.06, pct / 100)})` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pv-caption">
                <span className="pv-card-title">{course.name}</span>
                <span className="pv-card-meta">
                  {isFinished && (
                    <Sparkles size={11} strokeWidth={2.2} className="pv-meta-spark" aria-hidden="true" />
                  )}
                  {metaParts.join(' · ')}
                </span>
              </div>
            </div>

            {/* ================= BACK FACE (Earned Card Plate) ================= */}
            <div
              className={`pv-card-face pv-card-back sx-lib-hue-${course.hue}${isFinished ? ' is-shiny' : ''}`}
              aria-hidden={!flipped}
            >
              <div className="pv-back-plate">
                <div className="pv-back-head">
                  <div className="pv-back-origin">
                    {courseClass ? (
                      <>
                        <PixelEmblem kind={courseClass.symbol} size={18} dark={dark} />
                        <span>{courseClass.name}</span>
                      </>
                    ) : (
                      <span>Example Academy</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="pv-back-close"
                    aria-label={`Flip ${course.name} back`}
                    title="Flip Back"
                    tabIndex={flipped ? 0 : -1}
                    onClick={handleFlipToggle}
                  >
                    <RotateCw size={13} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </div>

                <div className="pv-back-body">
                  <div className="pv-back-topic">{course.topic}</div>
                  <div className="pv-back-name">{course.name}</div>
                  <div className="pv-back-status">
                    {isFinished
                      ? `All ${course.totalLessons} Lessons Earned`
                      : course.singleAssignment
                        ? `${course.singleAssignment.dueLabel} · ${course.completedLessons} of ${course.totalLessons} Lessons`
                        : `${course.completedLessons} of ${course.totalLessons} Lessons`}
                  </div>
                </div>

                <div className="pv-back-actions">
                  <button
                    type="button"
                    className={`pv-back-action${course.pinned ? ' is-active' : ''}`}
                    tabIndex={flipped ? 0 : -1}
                    onClick={e => {
                      e.stopPropagation()
                      onTogglePin(course.id)
                    }}
                  >
                    <Pin size={12} strokeWidth={2.1} aria-hidden="true" />
                    <span>{course.pinned ? 'Pinned' : 'Pin'}</span>
                  </button>

                  {!isFinished ? (
                    <button
                      type="button"
                      className="pv-back-action is-primary"
                      tabIndex={flipped ? 0 : -1}
                      onClick={e => {
                        e.stopPropagation()
                        setFlipped(false)
                        onCompleteDemo(course.id)
                      }}
                    >
                      <Check size={12} strokeWidth={2.4} aria-hidden="true" />
                      <span>
                        {course.singleAssignment ? 'Finish' : 'Earn'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="pv-back-action is-primary"
                      tabIndex={flipped ? 0 : -1}
                      onClick={e => {
                        e.stopPropagation()
                        onOpenCourse(course)
                      }}
                    >
                      <span>Open</span>
                    </button>
                  )}
                </div>
              </div>
              <div className="pv-caption pv-caption-ghost" aria-hidden="true">
                <span className="pv-card-title">{course.name}</span>
                <span className="pv-card-meta">{metaParts.join(' · ')}</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </motion.li>
  )
}
