// The real feed: connections and jobs from Syntax's course server, and its live rooms.
import { getSiteAccount } from '../account'
import { logInfo, logWarn } from '../core/log'
import { findInstalledCourseByServerId, removeInstalledCourse } from '../courses/courseSelectors'
import { syncCoursesWithServer } from '../courses/serverCourses'
import { buildJobs, RECENT_MS, type CourseLog } from './jobs'
import { openAccountLiveRoom, openLiveRoom, type LiveRoom } from './liveRoom'
import type { Activity, AiConnection, AiJob, AiSource, PersonHere, RemovedConnection, Result, UndoOutcome } from './types'
import { callAction, callServer } from '../core/server'
import type { RoomMessage, WireChange, WireCourse, WirePerson, WireRun } from './wire'

/** How often to look for new work: quickly while an AI works, slowly otherwise. */
const BUSY_LOOK_MS = 15_000
const QUIET_LOOK_MS = 90_000
/** The newest courses an AI touched today. More would only be a longer list nobody reads. */
const MOST_COURSES = 8
const MOST_ROOMS = 3
/** Enough of a course's history to cover a long job. */
const HISTORY = 120
/** A live link that drops and comes straight back (a proxy's idle timeout) is not Offline: it says so only after this. */
export const DOWN_GRACE_MS = 8_000

export function createServerSource(): AiSource {
  const logs = new Map<string, CourseLog>()
  const rooms = new Map<string, LiveRoom>()
  const people = new Map<string, Map<string, PersonHere>>()
  const down = new Set<string>()
  const undone = new Set<string>()
  let connected = 0
  let tell: ((activity: Activity) => void) | null = null
  let timer = 0

  const jobsNow = () => buildJobs([...logs.values()], getSiteAccount()?.uid ?? null, undone, Date.now())

  const grace = new Map<string, number>()
  /** Marks a live link up or down. Down counts only once it has stayed down a while, so a quick reconnect never flickers. */
  function setLive(key: string, live: boolean, then?: () => void) {
    window.clearTimeout(grace.get(key))
    grace.delete(key)
    if (live) {
      down.delete(key)
      publish()
      then?.()
      return
    }
    if (down.has(key)) return
    grace.set(key, window.setTimeout(() => {
      grace.delete(key)
      down.add(key)
      publish()
    }, DOWN_GRACE_MS))
  }

  function publish() {
    const here: Activity['people'] = {}
    for (const [id, list] of people) here[id] = [...list.values()]
    tell?.({ jobs: jobsNow(), people: here, live: down.size === 0 })
  }

  async function look() {
    window.clearTimeout(timer)
    const listed = await callAction('list_courses', {})
    if (!tell) return
    if (listed.ok) {
      const recent = listed.value.courses.filter(course => Date.now() - course.updatedAt < RECENT_MS).slice(0, MOST_COURSES)
      const working = new Set(jobsNow().filter(job => job.state === 'working').flatMap(job => job.steps.map(step => step.place.courseId)))
      await Promise.all(recent.filter(course => working.has(course.id) || logs.get(course.id)?.version !== course.version).map(read))
      for (const id of logs.keys()) if (!listed.value.courses.some(course => course.id === id)) logs.delete(id)
      if (!tell) return
      setRooms()
      publish()
    } else if (listed.why === 'failed') {
      logWarn('ai', 'ai.look_failed', listed.say, {})
    }
    const jobs = jobsNow()
    window.clearTimeout(timer)
    // Someone with no AI is asked about once, not all day. Coming back to the tab looks again.
    if (!connected && !jobs.length) return
    timer = window.setTimeout(lookIfSeen, jobs.some(job => job.state === 'working') ? BUSY_LOOK_MS : QUIET_LOOK_MS)
  }

  /** A tab nobody is looking at asks nothing. It looks again as soon as it is seen. */
  function lookIfSeen() {
    if (document.visibilityState === 'visible') void look()
  }

  async function read(course: WireCourse) {
    const id = encodeURIComponent(course.id)
    const after = Math.max(0, course.version - HISTORY)
    const [runs, changes, outline] = await Promise.all([
      callServer<{ runs: WireRun[] }>('GET', `/api/courses/${id}/runs`),
      callServer<{ changes: WireChange[] }>('GET', `/api/courses/${id}/changes?after=${after}`),
      callAction('read_outline', { courseId: course.id }),
    ])
    if (!runs.ok || !changes.ok) {
      logWarn('ai', 'ai.read_failed', 'The work on this course could not be read.', { courseId: course.id })
      return
    }
    logs.set(course.id, {
      id: course.id, name: course.name, version: course.version,
      outline: outline.ok ? outline.value : null, runs: runs.value.runs, changes: changes.value.changes,
    })
  }

  /** Rooms stay open for the newest courses an AI is working on. */
  function setRooms() {
    const working = jobsNow().filter(job => job.state === 'working').map(job => job.steps[0]!.place.courseId)
    const wanted = new Set(working.slice(0, MOST_ROOMS))
    for (const [id, room] of rooms) {
      if (wanted.has(id)) continue
      room.close()
      rooms.delete(id)
      people.delete(id)
      down.delete(id)
      window.clearTimeout(grace.get(id))
      grace.delete(id)
    }
    for (const id of wanted) {
      if (rooms.has(id)) continue
      rooms.set(id, openLiveRoom(id, {
        message: message => hear(id, message),
        live: live => setLive(id, live),
      }))
    }
  }

  function hear(courseId: string, message: RoomMessage) {
    if (message.type === 'ready') {
      people.set(courseId, new Map(message.people.filter(isOther).map(person => [person.clientId, { clientId: person.clientId }])))
      publish()
    } else if (message.type === 'people') {
      const here = people.get(courseId)
      if (message.joined && isOther(message.joined)) here?.set(message.joined.clientId, { clientId: message.joined.clientId })
      if (message.left) here?.delete(message.left)
      if (!message.moved) publish()
    } else if (message.type === 'change') {
      // The names and page numbers move with the change, so the course is read again, once per burst.
      if (message.actor.kind !== 'person') bringHome()
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void look(), 250)
    }
  }

  let home = 0
  /** Brings the AI's edits onto this device, so opening the page shows them. */
  function bringHome() {
    window.clearTimeout(home)
    home = window.setTimeout(() => void syncCoursesWithServer(), 600)
  }

  return {
    async connections() {
      const answer = await callServer<{ connections: AiConnection[]; removed?: RemovedConnection[] }>('GET', '/api/connections')
      if (!answer.ok) return answer
      connected = answer.value.connections.length
      return { ok: true, value: { list: answer.value.connections, removed: answer.value.removed ?? [] } }
    },
    async disconnect(id) {
      const answer = await callServer<{ ok: true }>('DELETE', `/api/connections/${encodeURIComponent(id)}`)
      return answer.ok ? { ok: true, value: null } : answer
    },
    async undo(job): Promise<Result<UndoOutcome>> {
      const answer = await callAction('undo_run', { runId: job.id })
      if (!answer.ok) return answer
      const { undone: back, kept } = answer.value
      if (!kept.length) undone.add(job.id)
      takeAwayMadeCourses(job, back.map(course => course.id))
      logInfo('ai', 'ai.job_undone', 'Undid an AI job.', { runId: job.id, undone: back.length, kept: kept.length })
      await syncCoursesWithServer()
      void look()
      return { ok: true, value: { undone: back.length, kept: kept.map(course => `${course.name}: ${course.reason}`) } }
    },
    watch(onChange) {
      tell = onChange
      void look()
      const accountRoom =
        typeof WebSocket === 'undefined'
          ? null
          : openAccountLiveRoom({
              message: message => {
                if (message.type === 'connection_revoked' || message.type === 'connection') {
                  window.dispatchEvent(new Event('syntax:ai-connections-changed'))
                }
                if (message.type === 'run' || message.type === 'course' || message.type === 'connection_revoked') {
                  window.clearTimeout(timer)
                  timer = window.setTimeout(() => void look(), 200)
                }
              },
              live: live => {
                const wasDown = down.has('__account__') || grace.has('__account__')
                // Coming back after any drop, something may have changed meanwhile: look again.
                setLive('__account__', live, wasDown ? () => {
                  window.dispatchEvent(new Event('syntax:ai-connections-changed'))
                  void look()
                } : undefined)
              },
            })
      const onOffline = () => {
        down.add('__offline__')
        publish()
      }
      const onOnline = () => {
        down.delete('__offline__')
        publish()
        lookIfSeen()
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        down.add('__offline__')
      }
      const seen = () => document.visibilityState === 'visible' && void look()
      document.addEventListener('visibilitychange', seen)
      window.addEventListener('offline', onOffline)
      window.addEventListener('online', onOnline)
      return () => {
        tell = null
        window.clearTimeout(timer)
        window.clearTimeout(home)
        accountRoom?.close()
        for (const wait of grace.values()) window.clearTimeout(wait)
        grace.clear()
        document.removeEventListener('visibilitychange', seen)
        window.removeEventListener('offline', onOffline)
        window.removeEventListener('online', onOnline)
        for (const room of rooms.values()) room.close()
        rooms.clear()
      }
    },
  }
}

/** This person's other tabs are still this person. */
function isOther(person: WirePerson): boolean {
  return person.userId !== getSiteAccount()?.uid
}

/** Undoing the job that made a course removes it from the account, so its copy here goes too. Progress stays. */
function takeAwayMadeCourses(job: AiJob, back: readonly string[]) {
  const made = new Set(job.steps.filter(step => step.madeCourse).map(step => step.place.courseId))
  for (const serverId of back) {
    if (!made.has(serverId)) continue
    const copy = findInstalledCourseByServerId(serverId)
    if (copy) removeInstalledCourse(copy.id)
  }
}
