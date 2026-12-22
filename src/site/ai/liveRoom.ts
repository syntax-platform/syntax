// One course's live room over a socket (server/src/live.ts). It joins, hears every change as it is
// saved, keeps its sign-in fresh, and joins again by itself when the link drops.
import { getSessionToken } from '../core/auth/sessionToken'
import { logInfo, logWarn } from '../core/log'
import { liveRoomUrl, type AccountRoomMessage, type RoomMessage } from './wire'

const FIRST_WAIT_MS = 1_000
const LONGEST_WAIT_MS = 30_000
/** The server closes a room whose token ran out. Sign-in tokens last a minute. */
const FRESH_TOKEN_MS = 40_000
/** The course is gone, or this person may no longer open it: trying again cannot help. */
const NO_ACCESS = new Set([4003, 4004])

export interface LiveRoom {
  close(): void
}

type CourseRoomListener = {
  message: (message: RoomMessage) => void
  live: (live: boolean) => void
}

interface SharedCourseRoom {
  listeners: Set<CourseRoomListener>
  socket: WebSocket | null
  joining: boolean
  isLive: boolean
  tries: number
  version: number | undefined
  retry: number
  refresh: number
  onOnline: () => void
}

const sharedCourseRooms = new Map<string, SharedCourseRoom>()

function stopSharedCourseRoom(courseId: string, room: SharedCourseRoom) {
  window.clearTimeout(room.retry)
  window.clearInterval(room.refresh)
  window.removeEventListener('online', room.onOnline)
  room.socket?.close()
  room.socket = null
  room.joining = false
  room.isLive = false
  sharedCourseRooms.delete(courseId)
}

/**
 * One course's live room over a socket. Shared per courseId within a tab so multiple callers
 * watching the same course reuse a single WebSocket.
 */
export function openLiveRoom(
  courseId: string,
  on: CourseRoomListener,
): LiveRoom {
  let room = sharedCourseRooms.get(courseId)
  const isNew = !room
  if (!room) {
    const created: SharedCourseRoom = {
      listeners: new Set(),
      socket: null,
      joining: false,
      isLive: false,
      tries: 0,
      version: undefined,
      retry: 0,
      refresh: 0,
      onOnline: () => {
        created.tries = 0
        if (!created.socket && !created.joining) void joinCourse(courseId, created)
      },
    }
    room = created
    sharedCourseRooms.set(courseId, room)
    window.addEventListener('online', room.onOnline)
  }

  room.listeners.add(on)
  if (isNew) {
    void joinCourse(courseId, room)
  } else if (room.isLive) {
    on.live(true)
  }

  const currentRoom = room
  return {
    close() {
      currentRoom.listeners.delete(on)
      if (currentRoom.listeners.size === 0 && sharedCourseRooms.get(courseId) === currentRoom) {
        stopSharedCourseRoom(courseId, currentRoom)
      }
    },
  }
}

async function joinCourse(courseId: string, room: SharedCourseRoom, forceFreshToken = false) {
  if (room.joining || room.socket || room.listeners.size === 0) return
  window.clearTimeout(room.retry)
  room.joining = true
  try {
    const url = liveRoomUrl()
    const token = url ? await getSessionToken(forceFreshToken ? { skipCache: true } : undefined) : null
    if (sharedCourseRooms.get(courseId) !== room || room.listeners.size === 0 || room.socket) return
    if (!url || !token) {
      retryCourse(courseId, room)
      return
    }
    const next = new WebSocket(url)
    room.socket = next
    next.onopen = () => next.send(JSON.stringify({ type: 'hello', token, courseId, since: room.version }))
    next.onmessage = event => {
      const message = parse(event.data)
      if (!message) return
      if (message.type === 'ready') {
        room.tries = 0
        room.version = message.version
        room.isLive = true
        for (const listener of room.listeners) listener.live(true)
        window.clearInterval(room.refresh)
        room.refresh = window.setInterval(() => void sendFreshToken(next), FRESH_TOKEN_MS)
        logInfo('ai', 'ai.room_joined', 'Watching this course live.', { courseId })
      }
      if (message.type === 'change') room.version = Math.max(room.version ?? 0, message.version)
      for (const listener of room.listeners) listener.message(message)
    }
    next.onclose = event => {
      window.clearInterval(room.refresh)
      if (room.socket === next) room.socket = null
      room.isLive = false
      if (sharedCourseRooms.get(courseId) !== room || room.listeners.size === 0) return
      if (NO_ACCESS.has(event.code)) {
        logInfo('ai', 'ai.room_ended', 'This course can no longer be watched.', { courseId, code: event.code })
        stopSharedCourseRoom(courseId, room)
        return
      }
      for (const listener of room.listeners) listener.live(false)
      retryCourse(courseId, room, event.code === 4001)
    }
  } finally {
    room.joining = false
  }
}

function retryCourse(courseId: string, room: SharedCourseRoom, forceFreshToken = false) {
  if (sharedCourseRooms.get(courseId) !== room || room.listeners.size === 0) return
  const wait = Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** room.tries) * (0.75 + Math.random() / 2)
  room.tries += 1
  if (room.tries === 3) logWarn('ai', 'ai.room_retrying', 'The live link is down. Trying again.', { courseId })
  room.retry = window.setTimeout(() => void joinCourse(courseId, room, forceFreshToken), wait)
}

type AccountRoomListener = {
  message: (message: AccountRoomMessage) => void
  live?: (live: boolean) => void
}

const sharedAccountListeners = new Set<AccountRoomListener>()
let sharedAccountSocket: WebSocket | null = null
let sharedAccountJoining = false
let sharedAccountLive = false
let sharedAccountTries = 0
let sharedAccountRetry = 0
let sharedAccountRefresh = 0
let sharedAccountOnlineHandler: (() => void) | null = null

function notifyAccountLive(live: boolean) {
  sharedAccountLive = live
  for (const listener of sharedAccountListeners) listener.live?.(live)
}

function stopSharedAccountRoom() {
  window.clearTimeout(sharedAccountRetry)
  window.clearInterval(sharedAccountRefresh)
  sharedAccountRetry = 0
  sharedAccountRefresh = 0
  if (sharedAccountOnlineHandler) {
    window.removeEventListener('online', sharedAccountOnlineHandler)
    sharedAccountOnlineHandler = null
  }
  sharedAccountSocket?.close()
  sharedAccountSocket = null
  sharedAccountJoining = false
  sharedAccountLive = false
  sharedAccountTries = 0
}

async function joinSharedAccountRoom(forceFreshToken = false) {
  if (sharedAccountJoining || sharedAccountSocket || sharedAccountListeners.size === 0) return
  window.clearTimeout(sharedAccountRetry)
  sharedAccountJoining = true
  try {
    const url = liveRoomUrl()
    const token = url ? await getSessionToken(forceFreshToken ? { skipCache: true } : undefined) : null
    if (sharedAccountListeners.size === 0 || sharedAccountSocket) return
    if (!url || !token) {
      retrySharedAccountRoom()
      return
    }
    const next = new WebSocket(url)
    sharedAccountSocket = next
    next.onopen = () => next.send(JSON.stringify({ type: 'hello', token, scope: 'account' }))
    next.onmessage = event => {
      const message = parseAccount(event.data)
      if (!message) return
      if (message.type === 'ready') {
        sharedAccountTries = 0
        notifyAccountLive(true)
        window.clearInterval(sharedAccountRefresh)
        sharedAccountRefresh = window.setInterval(() => void sendFreshToken(next), FRESH_TOKEN_MS)
      }
      for (const listener of sharedAccountListeners) listener.message(message)
    }
    next.onclose = event => {
      window.clearInterval(sharedAccountRefresh)
      if (sharedAccountSocket === next) sharedAccountSocket = null
      sharedAccountLive = false
      if (sharedAccountListeners.size === 0) return
      if (NO_ACCESS.has(event.code)) return
      notifyAccountLive(false)
      retrySharedAccountRoom(event.code === 4001)
    }
  } finally {
    sharedAccountJoining = false
  }
}

function retrySharedAccountRoom(forceFreshToken = false) {
  if (sharedAccountListeners.size === 0) return
  const wait = Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** sharedAccountTries) * (0.75 + Math.random() / 2)
  sharedAccountTries += 1
  sharedAccountRetry = window.setTimeout(() => void joinSharedAccountRoom(forceFreshToken), wait)
}

/**
 * Account-wide live room (server/src/live.ts): announces runs, course changes, and revoked
 * connections without polling. Shared across callers in the same tab so only one socket opens.
 */
export function openAccountLiveRoom(on: AccountRoomListener): LiveRoom {
  sharedAccountListeners.add(on)
  if (sharedAccountLive) on.live?.(true)
  if (sharedAccountListeners.size === 1) {
    sharedAccountOnlineHandler = () => {
      sharedAccountTries = 0
      if (!sharedAccountSocket && !sharedAccountJoining) void joinSharedAccountRoom()
    }
    window.addEventListener('online', sharedAccountOnlineHandler)
    void joinSharedAccountRoom()
  }

  return {
    close() {
      sharedAccountListeners.delete(on)
      if (sharedAccountListeners.size === 0) stopSharedAccountRoom()
    },
  }
}

function parseAccount(raw: unknown): AccountRoomMessage | null {
  if (typeof raw !== 'string') return null
  try {
    const value = JSON.parse(raw) as AccountRoomMessage
    return value && typeof value.type === 'string' ? value : null
  } catch {
    return null
  }
}

async function sendFreshToken(socket: WebSocket) {
  // Bypass Clerk's short-lived token cache so reauth always sends a newly minted JWT before expiry.
  const token = await getSessionToken({ skipCache: true })
  if (token && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'reauth', token }))
}

function parse(data: unknown): RoomMessage | null {
  try {
    return JSON.parse(String(data)) as RoomMessage
  } catch {
    logWarn('ai', 'ai.room_unread', 'A live message could not be read.', {})
    return null
  }
}
