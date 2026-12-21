// TRIAL (trial/step4-manage): the Library's Made by You row.
import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { CourseCover } from '../../../components/CourseCover'
import { Section } from '../../../ui/page'
import { Button } from '../../../ui/action'
import { openCreate } from '../../createSheetState'
import { coverOfMade, listMadeCourses, type MadeCourse } from '../createClient'
import { OwnerStrip, StandingChip } from './manage'
import './manage.css'

export function MadeByYouRow() {
  const [courses, setCourses] = useState<MadeCourse[]>([])
  useEffect(() => {
    void listMadeCourses().then(result => result.ok && setCourses(result.value))
  }, [])
  if (courses.length === 0) return null
  return (
    <Section
      className="sx-library-panel"
      title="Made by You"
      control={
        <Button variant="quiet" onClick={() => openCreate('library')}>
          Manage <ChevronRight size={15} aria-hidden="true" />
        </Button>
      }
      testId="library-made-by-you"
    >
      <div className="sx-trial-made-row">
        {courses.map(course => {
          const cover = coverOfMade(course)
          return (
            <button key={course.id} type="button" className="sx-trial-made-card" onClick={() => openCreate('library')}>
              <span className="sx-trial-made-cover">
                <CourseCover
                  course={{ id: course.id, name: course.name, completedLessons: 0, totalLessons: Math.max(course.lessons, 1), hasOpenedLesson: false, hue: cover.hue, art: cover.art }}
                  showBadgeSlot={false}
                  showProgressLine={false}
                />
              </span>
              <span className="sx-trial-made-name">{course.name}</span>
              <StandingChip course={course} />
            </button>
          )
        })}
      </div>
    </Section>
  )
}

/** TRIAL: over a course you made, a small strip that says it is yours and leads back to managing it. */
export function OwnerStripFor({ courseId }: { courseId: string }) {
  const [mine, setMine] = useState<MadeCourse | null>(null)
  useEffect(() => {
    void listMadeCourses().then(result => {
      if (result.ok) setMine(result.value.find(item => item.id === courseId || item.serverId === courseId || courseId.endsWith(item.id)) ?? null)
    })
  }, [courseId])
  if (!mine) return null
  return (
    <div className="sx-trial-owner-wrap">
      <OwnerStrip course={mine} onManage={() => openCreate('course')} />
    </div>
  )
}
