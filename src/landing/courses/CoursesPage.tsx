// The Courses page: every course Syntax ships, each with its lessons and a button straight into it.
// Starting one adds it to this device and opens it (src/site/entryLinks.ts); no account needed.
import { ArrowRight, Plus } from 'lucide-react'
import { Reveal } from '../shared/Reveal'
import { SiteFooter } from '../shared/SiteFooter'
import { SiteHeader } from '../shared/SiteHeader'
import { MAKE_URL } from '../shared/links'
import { CourseCard } from './CourseCard'
import { COURSES, questionCount } from './courseList'
import './courses.css'

export function CoursesPage() {
  const questions = COURSES.reduce((sum, course) => sum + questionCount(course), 0)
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
          </div>
        </section>

        <section className="lp-courses-section" aria-label="All courses">
          <div className="lp-section-inner lp-courses-grid">
            {COURSES.map((course, i) => (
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
                  Write what you want to learn. Your AI writes the lessons, Syntax checks every question, and you play it straight
                  away.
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
