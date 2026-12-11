/* The Canvas home, the first screen after sign-in: the Syntax Canvas mark, the AI button with three
   marks and the account avatar on top, then the person's courses as Syntax course covers. */
import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { authClient } from '../../lib/auth'
import { navigate } from '../../lib/navigate'
import { Avatar } from '../../components/ui/avatar'
import { ConnectModal } from '../../components/ConnectModal'
import { ConnectAiButton } from './ConnectAiButton'
import { CourseCover, coverLook } from './CourseCover'
import '../tokens.css'
import './courseHome.css'

interface CourseListing {
  canvasId: string
  name: string
  course: { id: string }
  updatedAt: number
}

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; courses: CourseListing[] }

/** A small course to start from: one lesson with one text page. */
function starterCourse() {
  const suffix = Math.random().toString(36).slice(2, 8)
  return {
    schemaVersion: 1,
    kind: 'course',
    id: `new-course-${suffix}`,
    name: 'New Course',
    levelSize: 4,
    lessons: [
      {
        id: 'lesson-1',
        name: 'Lesson 1',
        pages: [{ id: 'welcome', kind: 'text', input: { title: 'Welcome', body: 'Write your first page here.' } }],
      },
    ],
  }
}

export function CourseHome() {
  const { data: session } = authClient.useSession()
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [showConnect, setShowConnect] = useState(false)

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    fetch('/api/courses', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error(`The server answered ${res.status}.`)
        const body = (await res.json()) as { courses: CourseListing[] }
        if (live) setLoad({ state: 'ready', courses: body.courses })
      })
      .catch((error: unknown) => {
        console.error('[course-home] could not load courses', error)
        if (live) setLoad({ state: 'error', message: error instanceof Error ? error.message : 'Something went wrong.' })
      })
    return () => {
      live = false
    }
  }, [attempt])

  const createCourse = async () => {
    if (creating) return
    setCreating(true)
    setCreateError(null)
    try {
      const res = await fetch('/api/courses', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ course: starterCourse() }),
      })
      const body = (await res.json().catch(() => ({}))) as { canvasId?: string; error?: string }
      if (!res.ok || !body.canvasId) throw new Error(body.error ?? `The server answered ${res.status}.`)
      navigate(`/c/${body.canvasId}`)
    } catch (error) {
      console.error('[course-home] could not make a course', error)
      setCreateError(error instanceof Error ? error.message : 'Something went wrong.')
      setCreating(false)
    }
  }

  const newCourse = (
    <button type="button" className="cx-home-new" onClick={createCourse} disabled={creating} data-testid="new-course">
      <span className="cx-home-new-box">
        <Plus size={28} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="cx-home-name">{creating ? 'Making Your Course' : 'New Course'}</span>
    </button>
  )

  return (
    <div className="cx-home">
      <header className="cx-home-bar">
        <a className="cx-home-mark" href="/" onClick={(e) => e.preventDefault()}>
          <span className="cx-home-mark-syntax">Syntax</span>
          <span className="cx-home-mark-canvas">Canvas</span>
        </a>
        <div className="cx-home-bar-end">
          <ConnectAiButton onClick={() => setShowConnect(true)} />
          <button type="button" className="cx-home-avatar" aria-label="Settings" onClick={() => navigate('/settings')}>
            <Avatar size={32} name={session?.user.name ?? ''} image={session?.user.image ?? undefined} />
          </button>
        </div>
      </header>

      <main className="cx-home-main">
        {load.state === 'loading' ? (
          <p className="cx-home-note" role="status">Loading Your Courses</p>
        ) : load.state === 'error' ? (
          <div className="cx-home-center" role="alert">
            <p className="cx-home-note">Your courses could not be loaded. {load.message}</p>
            <button type="button" className="cx-home-retry" onClick={() => {
                setLoad({ state: 'loading' })
                setAttempt((n) => n + 1)
              }}>
              Try Again
            </button>
          </div>
        ) : load.courses.length === 0 ? (
          <div className="cx-home-center cx-home-empty">{newCourse}</div>
        ) : (
          <ul className="cx-home-grid">
            {load.courses.map((course) => {
              const look = coverLook(course.course.id)
              return (
                <li key={course.canvasId}>
                  <a
                    className="cx-home-card"
                    href={`/c/${course.canvasId}`}
                    onClick={(e) => {
                      e.preventDefault()
                      navigate(`/c/${course.canvasId}`)
                    }}
                  >
                    <CourseCover name={course.name} hue={look.hue} art={look.art} />
                    <span className="cx-home-name">{course.name}</span>
                  </a>
                </li>
              )
            })}
            <li>{newCourse}</li>
          </ul>
        )}
        {createError && (
          <p className="cx-home-note cx-home-error" role="alert">
            The course could not be made. {createError}
          </p>
        )}
      </main>
      {showConnect && <ConnectModal onClose={() => setShowConnect(false)} />}
    </div>
  )
}
