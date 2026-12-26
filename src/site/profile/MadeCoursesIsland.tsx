// Published courses made by this account, shown in Profile's own existing Island + Lane + LessonTile style.
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  coverOfMade,
  ensureCourseOpenable,
  listMakerPublishedCourses,
  subscribeMadeCourses,
  type MadeCourse,
  type MakerInfo,
} from '../create/space/createClient'
import { logInfo } from '../core/log'
import { notify } from '../notice/notify'
import { LessonTile } from '../pixelCards/LessonTile'
import { Button } from '../ui/action'
import { Island, IslandHeader } from '../ui/island'
import { Lane } from '../ui/lane'
import { Arrive } from '../ui/loading'

export interface MadeCoursesIslandProps {
  /** 'me' for the signed-in owner's profile, or another maker's user id for a visitor view. */
  userId: string
  isOwner: boolean
  /** Account display name (read from the account, never from the course file). */
  makerName: string
  onNavigate: (path: string) => void
}

const alike = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function MadeCoursesIsland(props: MadeCoursesIslandProps) {
  return <MadeCourses key={props.userId} {...props} />
}

function MadeCourses({ userId, isOwner, makerName, onNavigate }: MadeCoursesIslandProps) {
  const [courses, setCourses] = useState<MadeCourse[]>([])
  const [maker, setMaker] = useState<MakerInfo | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const requestSeq = useRef(0)

  const refresh = useCallback(async () => {
    const seq = requestSeq.current + 1
    requestSeq.current = seq
    const reply = await listMakerPublishedCourses(userId)
    if (seq !== requestSeq.current) return
    if (reply.ok) {
      const { maker, courses } = reply.value
      setMaker(was => (alike(was, maker) ? was : maker))
      setCourses(was => (alike(was, courses) ? was : courses))
      setLoadError(null)
    } else {
      setLoadError(reply.say || 'Could not load published courses right now.')
    }
    setLoaded(true)
  }, [userId])

  // Again each time its page is shown again: what is there stays until something else has come.
  useEffect(() => {
    void refresh()
    const unsubscribe = subscribeMadeCourses(() => void refresh())
    return () => {
      requestSeq.current += 1
      unsubscribe()
    }
  }, [refresh])

  const shownName = maker?.name || makerName
  const official = Boolean(maker?.official)

  async function openCourse(course: MadeCourse) {
    const ready = await ensureCourseOpenable(course)
    if (!ready.ok) {
      notify(ready.say, { tone: 'error', source: 'profile' })
      return
    }
    logInfo('course', 'course.opened', `Opened made course "${course.name}" from Profile.`, {
      courseId: ready.value,
      courseName: course.name,
      source: 'profile-made',
    })
    onNavigate(`/course/${encodeURIComponent(ready.value)}`)
  }

  return (
    <Island
      as="section"
      className="sx-profile-section"
      aria-labelledby="profile-made-heading"
      data-testid="profile-made-courses"
    >
      <IslandHeader
        title={isOwner ? 'Courses You Made' : `Made by ${shownName}`}
        titleId="profile-made-heading"
        subtitle={
          courses.length > 0
            ? `Published under ${shownName}`
            : undefined
        }
      />
      <Arrive
        state={courses.length > 0 ? 'here' : !loaded ? 'coming' : loadError ? 'failed' : 'here'}
        label="Loading Courses"
        shape={<i className="sx-shape" style={{ height: 120 }} />}
        problem={{ title: 'These Courses Could Not Be Loaded', description: loadError ?? undefined }}
        onTryAgain={() => void refresh()}
      >{courses.length > 0 ? (
        <Lane
          ariaLabel={isOwner ? 'Courses You Made' : `Made by ${shownName}`}
          size="compact"
          testId="profile-made-lane"
        >
          {courses.map(course => {
            const cover = coverOfMade(course)
            return (
              <div key={course.id} className="sx-profile-lane-item">
                <LessonTile
                  lesson={{
                    id: course.id,
                    name: course.name,
                    hue: cover.hue,
                    art: cover.art,
                    totalLessons: Math.max(course.lessons, 1),
                    completedLessons: 0,
                    hasOpenedLesson: false,
                  }}
                  href={`/course/${encodeURIComponent(course.id)}`}
                  line={`${course.lessons} ${course.lessons === 1 ? 'Lesson' : 'Lessons'}`}
                  official={official}
                  onClick={event => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                    event.preventDefault()
                    void openCourse(course)
                  }}
                />
              </div>
            )
          })}
        </Lane>
      ) : isOwner ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <p className="sx-pt-none" style={{ margin: 0 }}>
            Publish a course from Create and it stands here.
          </p>
          <Button size="compact" variant="outline" onClick={() => onNavigate('/create')} data-testid="profile-made-open-create">
            Open Create
          </Button>
        </div>
      ) : (
        <p className="sx-pt-none" data-testid="profile-made-visitor-empty">
          {shownName} has not published any courses yet.
        </p>
      )}</Arrive>
    </Island>
  )
}
