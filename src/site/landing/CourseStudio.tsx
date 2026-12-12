import { useRef, useState } from 'react'
import { m, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { CourseCover } from '../components/CourseCover'
import { getSampleCourses } from '../courses/samples'
import { siteCourseToLibraryCourse } from '../library/libraryData'
import { logInfo } from '../core/log'

const examples = [
  { topic: 'Photosynthesis for Grade 9', lessons: ['Inside a Leaf', 'Catching Sunlight', 'Turning Air Into Sugar'] },
  { topic: 'How to Beat My Friend at Chess', lessons: ['Control the Centre', 'Set a Fork', 'Find Mate in Two'] },
  { topic: 'My Quiz on Friday', lessons: ['What Do I Remember?', 'Practise the Hard Parts', 'Take a Mock Quiz'] },
]

const shelf = getSampleCourses().filter(course => course.name.length <= 22).slice(0, 10)
const covers = shelf.map(course => ({
  ...siteCourseToLibraryCourse(course), hasOpenedLesson: false, completedLessons: 0,
}))

function CourseShelf({ onPick }: { onPick: (topic: string) => void }) {
  const strip = useRef<HTMLDivElement>(null)
  const manual = useRef(false)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: strip, offset: ['start end', 'end start'] })
  useMotionValueEvent(scrollYProgress, 'change', progress => {
    const row = strip.current
    if (row && !still && !manual.current) row.scrollLeft = Math.max(0, .55 - progress) * row.clientWidth * .32
  })
  const takeOver = () => { manual.current = true }
  const slide = (direction: number) => {
    takeOver()
    const row = strip.current
    if (row) row.scrollBy({ left: direction * row.clientWidth * .72, behavior: still ? 'instant' : 'smooth' })
  }
  return <section className="land-shelf">
    <div className="land-shelf-heading">
      <div>
        <h2>Course <strong>shelf</strong></h2>
        <p>Choose a sample course to see its first three lessons.</p>
      </div>
      <div className="land-arrows">
        <button aria-label="Previous Courses" onClick={() => slide(-1)}><ArrowLeft /></button>
        <button aria-label="Next Courses" onClick={() => slide(1)}><ArrowRight /></button>
      </div>
    </div>
    <div ref={strip} className="land-strip" onPointerDown={takeOver} onFocus={takeOver}
      onWheel={event => { if (event.deltaX || event.shiftKey) takeOver() }}>
      {covers.map(course => <button key={course.id} onClick={() => onPick(course.name)}>
        <CourseCover course={course} showBadgeSlot={false} showProgressLine={false} />
        <span>{course.name} <ArrowUpRight size={19}/></span>
      </button>)}
    </div>
  </section>
}

function LessonPath({ topic }: { topic: string }) {
  const still = useReducedMotion()
  const lessons = examples.find(item => item.topic === topic)?.lessons
    ?? shelf.find(course => course.name === topic)?.lessons.slice(0, 3).map(lesson => lesson.name)
  const count = lessons ? 3 : Math.min(3, Math.ceil(topic.length / 4))
  return <div className="land-path" aria-live="polite">
    <svg className="land-pencil" aria-hidden="true" viewBox="0 0 160 64" fill="var(--sx-bg)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <g transform="rotate(-18 80 32)">
        <path d="M8 32L37 20H139Q149 20 149 31T139 44H37Z" />
        <path d="M37 20L43 26L37 32L43 38L37 44M43 26H128M43 38H128M128 20V44M134 20V44" />
        <path d="M8 32L21 27V37Z" fill="currentColor" />
      </g>
    </svg>
    <span>{lessons ? 'Example Lessons' : topic ? 'Your AI will fill in the lessons.' : 'Your course starts here.'}</span>
    <ol>
      {Array.from({ length: count }, (_, index) =>
        <m.li key={index} initial={still ? false : { scale: .7, y: 20 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 19, delay: lessons ? index * .08 : 0 }}>
          <span>{index + 1}</span>{lessons?.[index] ?? <i aria-hidden="true" />}
        </m.li>)}
    </ol>
  </div>
}

export function CourseStudio() {
  const still = useReducedMotion()
  const input = useRef<HTMLInputElement>(null)
  const [topic, setTopic] = useState('')
  const [empty, setEmpty] = useState(false)
  const change = (value: string) => {
    setTopic(value)
    setEmpty(false)
  }
  return <>
    <CourseShelf onPick={name => {
      change(name)
      input.current?.focus({ preventScroll: true })
      input.current?.closest('section')?.scrollIntoView({ behavior: still ? 'instant' : 'smooth' })
    }} />
    <section className="land-make">
      <form onSubmit={event => {
        event.preventDefault()
        if (!topic.trim()) {
          setEmpty(true)
          input.current?.focus()
          logInfo('landing', 'landing.topic_empty', 'Course needs a topic.')
          return
        }
        window.location.hash = '/create?topic=' + encodeURIComponent(topic.trim())
      }}>
        <h2><label htmlFor="land-topic">I want to <strong>learn…</strong></label></h2>
        <input ref={input} id="land-topic" value={topic} placeholder="How do black holes form?"
          aria-invalid={empty} aria-describedby={empty ? 'land-error' : undefined}
          onChange={event => change(event.target.value)} />
        {empty && <div id="land-error" role="alert">Type a topic or choose an example below.</div>}
        <div className="land-examples">
          {examples.map(item => <button type="button" key={item.topic} aria-pressed={item.topic === topic}
            onClick={() => change(item.topic)}>{item.topic}</button>)}
        </div>
        <button className="land-button">Make It With Your AI <ArrowRight size={20}/></button>
      </form>
      <LessonPath topic={topic.trim()} />
    </section>
  </>
}
