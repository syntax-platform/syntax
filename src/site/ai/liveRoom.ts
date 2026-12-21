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

export function openLiveRoom(
  courseId: string,
  on: { message: (message: RoomMessage) => void; live: (live: boolean) => void },
): LiveRoom {
  let socket: WebSocket | null = null
  let closed = false
  let tries = 0
  let version: number | undefined
  let retry = 0
  let refresh = 0

  async function join() {
    window.clearTimeout(retry)
    const url = liveRoomUrl()
    const token = url ? await getSessionToken() : null
    if (closed || socket) return
    if (!url || !token) return again()
    const next = new WebSocket(url)
    socket = next
    next.onopen = () => next.send(JSON.stringify({ type: 'hello', token, courseId, since: version }))
    next.onmessage = event => {
      const message = parse(event.data)
      if (!message) return
      if (message.type === 'ready') {
        tries = 0
        version = message.version
        on.live(true)
        refresh = window.setInterval(() => void sendFreshToken(next), FRESH_TOKEN_MS)
        logInfo('ai', 'ai.room_joined', 'Watching this course live.', { courseId })
      }
      if (message.type === 'change') version = Math.max(version ?? 0, message.version)
      on.message(message)
    }
    next.onclose = event => {
      window.clearInterval(refresh)
      if (socket === next) socket = null
      if (closed) return
      if (NO_ACCESS.has(event.code)) {
        closed = true
        logInfo('ai', 'ai.room_ended', 'This course can no longer be watched.', { courseId, code: event.code })
        return
      }
      on.live(false)
      again()
    }
  }

  function again() {
    if (closed) return
    const wait = Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** tries) * (0.75 + Math.random() / 2)
    tries += 1
    if (tries === 3) logWarn('ai', 'ai.room_retrying', 'The live link is down. Trying again.', { courseId })
    retry = window.setTimeout(() => void join(), wait)
  }

  const onOnline = () => {
    tries = 0
    if (!socket) void join()
  }
  window.addEventListener('online', onOnline)
  void join()

  return {
    close() {
      closed = true
      window.clearTimeout(retry)
      window.clearInterval(refresh)
      window.removeEventListener('online', onOnline)
      socket?.close()
      socket = null
    },
  }
}

type AccountRoomListener = {
  message: (message: AccountRoomMessage) => void
  live?: (live: boolean) => void
}

let sharedAccountListeners = new Set<AccountRoomListener>()
let sharedAccountSocket: WebSocket | null = null
let sharedAccountTries = 0
let sharedAccountRetry = 0
let sharedAccountRefresh = 0
let sharedAccountOnlineHandler: (() => void) | null = null

function notifyAccountLive(live: boolean) {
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
  sharedAccountTries = 0
}

async function joinSharedAccountRoom() {
  window.clearTimeout(sharedAccountRetry)
  const url = liveRoomUrl()
  const token = url ? await getSessionToken() : null
  if (sharedAccountListeners.size === 0 || sharedAccountSocket) return
  if (!url || !token) return retrySharedAccountRoom()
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
    if (sharedAccountListeners.size === 0) return
    if (NO_ACCESS.has(event.code)) return
    notifyAccountLive(false)
    retrySharedAccountRoom()
  }
}

function retrySharedAccountRoom() {
  if (sharedAccountListeners.size === 0) return
  const wait = Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** sharedAccountTries) * (0.75 + Math.random() / 2)
  sharedAccountTries += 1
  sharedAccountRetry = window.setTimeout(() => void joinSharedAccountRoom(), wait)
}

/**
 * Account-wide live room (server/src/live.ts): announces runs, course changes, and revoked
 * connections without polling. Shared across callers in the same tab so only one socket opens.
 */
export function openAccountLiveRoom(on: AccountRoomListener): LiveRoom {
  sharedAccountListeners.add(on)
  if (sharedAccountListeners.size === 1) {
    sharedAccountOnlineHandler = () => {
      sharedAccountTries = 0
      if (!sharedAccountSocket) void joinSharedAccountRoom()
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
  const token = await getSessionToken()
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
