// Alpha has a server of its own, so a broken change can never reach anybody's real work. What a person has is copied
// there, one way, when they open Alpha: the site they are on sends it, and Alpha can never read or write the real one.
import { besideCourse } from '@syntax-platform/course'
import { readSavedCourses } from '../../courses'
import { officialLibraryIds } from '../../courses/account'
import { logInfo } from '../log'
import { callAction } from '../server'
import { localPreferences, localWork } from './accountSync'

const alphaServer = () => (import.meta.env.VITE_SYNTAX_ALPHA_SERVER_URL as string | undefined)?.trim().replace(/\/+$/, '') || null

/** Opening Alpha never waits longer than this. What was not sent by then is copied the next time. */
const LONGEST_MS = 8_000

/** Copies the courses made here, the Library, the progress and the settings to Alpha. A course already there is left as it is. */
export async function copyToAlpha(): Promise<void> {
  const server = alphaServer()
  if (!server) return
  let late = 0
  await Promise.race([send(server), new Promise(resolve => { late = window.setTimeout(resolve, LONGEST_MS) })])
  window.clearTimeout(late)
}

async function send(server: string): Promise<void> {
  let copied = 0
  // Courses first: progress on a course the server does not know is not kept.
  for (const { doc, isSample, id, serverId } of readSavedCourses()) {
    if (!doc || isSample) continue
    const made = await callAction('create_course', { ...besideCourse(doc), requestId: `copy-${serverId ?? id}`.slice(0, 64) }, { server })
    if (made.ok) copied += 1
    else if (made.why !== 'failed') return
  }
  const kept = await callAction('sync_progress', { ...localWork(), library: officialLibraryIds(), preferences: localPreferences() }, { server })
  if (kept.ok) logInfo('channel', 'channel.copied_to_alpha', 'Copied your courses and progress to Alpha.', { courses: copied })
}
