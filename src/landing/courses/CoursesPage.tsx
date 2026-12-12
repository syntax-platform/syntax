// The Courses page: every course Syntax ships, each with its lessons and a button straight into it.
// Starting one adds it to this device and opens it (src/site/entryLinks.ts); no account needed.
import { useState } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { Planet } from '../../site/ui/planet'
import { Reveal } from '../shared/Reveal'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import { MAKE_URL } from '../shared/links'
import { CourseCard } from './CourseCard'
import { COURSES, planetFor, questionCount } from './courseList'
import './courses.css'

/** The subjects the courses are in, in the order they first appear. */
const SUBJECTS = [...new Set(COURSES.map(course => course.subject))]

export function CoursesPage() {
  const questions = COURSES.reduce((sum, course) => sum + questionCount(course), 0)
  const [subject, setSubject] = useState<string | null>(null)
  const shown = subject ? COURSES.filter(course => course.subject === subject) : COURSES
  return (
    <div className="lp-page" id="top">
      <a className="lp-skip" href="#main">
        Skip to the page
      </a>
      <SiteHeader current="courses" />
      <main id="main">
        <section className="lp-page-head" aria-labelledby="courses-title">
          <div className="lp-section-inner">
            <h1 id="courses-title" className="lp-h1 lp-page-title">
              Courses
            </h1>
            <p className="lp-lead">
              {COURSES.length} free courses with {questions} questions between them. Every lesson is a short run of questions you
              answer, and you can start one without an account.
            </p>
            <div className="lp-chips lp-course-filter" role="radiogroup" aria-label="Show courses in">
              <button
                type="button"
                role="radio"
                className="lp-chip"
                aria-checked={subject === null}
                onClick={() => setSubject(null)}
              >
                All
              </button>
              {SUBJECTS.map(name => (
                <button
                  key={name}
                  type="button"
                  role="radio"
                  className="lp-chip"
                  aria-checked={subject === name}
                  onClick={() => setSubject(name)}
                >
                  <Planet category={planetFor(name)} size={22} initials="none" paused={true} ariaLabel="" />
                  {name}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-courses-section" aria-label="All courses">
          <div className="lp-section-inner lp-courses-grid">
            {shown.map((course, i) => (
              <Reveal key={course.id} delay={Math.min(i, 3) * 60}>
                <CourseCard course={course} full={true} />
              </Reveal>
            ))}
            <Reveal delay={180}>
              <article className="lp-course lp-course-own" aria-labelledby="course-own">
                <span className="lp-course-own-mark" aria-hidden="true">
                  <Plus size={28} strokeWidth={2.25} />
                </span>
                <h2 id="course-own" className="lp-course-name">
                  Want a course on something else?
                </h2>
                <p className="lp-course-text">
                  Connect ChatGPT, Gemini or Claude to Syntax once, then ask it for one. Syntax checks every answer before you
                  play.
                </p>
                <a className="lp-course-go" href={MAKE_URL}>
                  Make a Course <ArrowRight size={16} aria-hidden="true" />
                </a>
              </article>
            </Reveal>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
