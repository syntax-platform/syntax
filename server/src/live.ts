// The live rooms: one per course. A tab says hello with its Clerk token and the version it has,
// gets `ready` and any changes it missed, then hears every change, who is where, and role changes.
// Edits never travel over the socket: every writer uses the same HTTP and MCP door, and the room
// only announces what committed.
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { AuthConfig } from './auth.ts'
import { CLOCK_SKEW_MS, verifyClerkToken } from './auth.ts'
import { changesAfter, events, listAccountRuns, listRuns, readCourse, roleOf, type Change, type CourseEvent, type Role, type RunSummary } from './courses.ts'
import type { Db } from './db/index.ts'
import { log } from './log.ts'

/** What the room needs from a socket, so tests can use a plain object. */
export interface LiveSocket {
  send(data: string): void
  close(code: number, reason: string): void
}

interface Person {
  clientId: string
  userId: string
  kind: 'person'
  lessonId?: string
  pageId?: string
}

interface Client {
  socket: LiveSocket
  person: Person
  courseId: string
  role: Role
  expiry?: NodeJS.Timeout
  /** Set while the tab is joining, so a live edit is not delivered before the changes it missed. */
  held?: string[]
}

interface AccountClient {
  socket: LiveSocket
  clientId: string
  userId: string
  expiry?: NodeJS.Timeout
}

const HelloCourse = z.object({ type: z.literal('hello'), token: z.string(), courseId: z.string(), since: z.number().int().min(0).optional() })
const HelloAccount = z.object({ type: z.literal('hello'), token: z.string(), scope: z.literal('account') })
const Hello = z.union([HelloCourse, HelloAccount])
const Here = z.object({ type: z.literal('here'), lessonId: z.string().max(64).optional(), pageId: z.string().max(64).optional() })
const Reauth = z.object({ type: z.literal('reauth'), token: z.string() })
const Message = z.union([Hello, Here, Reauth])

export class Live {
  private rooms = new Map<string, Set<Client>>()
  private accountRooms = new Map<string, Set<AccountClient>>()
  private readonly db: Db
  private readonly auth: AuthConfig

  constructor(db: Db, auth: AuthConfig) {
    this.db = db
    this.auth = auth
    events.on('change', this.changed)
    events.on('access', this.access)
    events.on('published', this.published)
    events.on('unpublished', this.unpublished)
    events.on('run', this.runUpdated)
    events.on('course', this.courseUpdated)
    events.on('connection_revoked', this.connectionRevoked)
    events.on('publish_asked', this.publishAsked)
    events.on('presence', this.presence)
  }

  private changed = (id: string, change: Change) => this.broadcast(id, { type: 'change', ...change })
  private published = (id: string, version: number, number: number) => this.broadcast(id, { type: 'published', version, number })
  private unpublished = (id: string) => this.broadcast(id, { type: 'unpublished' })
  private runUpdated = (run: RunSummary) => {
    if (run.courseId) this.broadcast(run.courseId, { type: 'run', run })
    this.broadcastAccount(run.actorId, { type: 'run', run })
  }
  private courseUpdated = (update: CourseEvent) => {
    const { userId, ...rest } = update
    this.broadcastAccount(userId, { type: 'course', ...rest })
  }
  /** An AI asked the person to publish: an open Create opens its Publish window on the course. */
  private publishAsked = ({ userId, ...ask }: { userId: string; courseId: string; version: number; aiName: string | null }) =>
    this.broadcastAccount(userId, { type: 'publish_asked', ...ask })
  private presence = ({ userId, ...update }: { userId: string; connectionId: string; connected: boolean; connectedSince: number | null; lastCallAt: number | null }) =>
    this.broadcastAccount(userId, { type: 'connection', ...update })
  private connectionRevoked = (connectionId: string, userId: string) =>
    this.broadcastAccount(userId, { type: 'connection_revoked', connectionId })
  private access = (id: string) => {
    void this.recheck(id).catch(error => {
      log('warn', 'live.recheck_failed', { courseId: id, error: String(error) })
      for (const client of this.rooms.get(id) ?? []) this.drop(client, 1011, 'Please reopen this course.')
    })
  }

  /** Attach a socket. Returns the handlers its transport calls. */
  connect(socket: LiveSocket): { message(data: string): Promise<void>; closed(): void } {
    let client: Client | undefined
    let accountClient: AccountClient | undefined
    let joining = false
    // Set when the socket closes, including during hello, before `client` is assigned.
    const gone = { left: false }
    const send = (data: object) => socket.send(JSON.stringify(data))
    return {
      message: async data => {
        let parsed: z.infer<typeof Message>
        try {
          parsed = Message.parse(JSON.parse(data))
        } catch {
          return send({ type: 'error', error: 'Messages are JSON: hello { token, courseId, since } or hello { token, scope: "account" }, here { lessonId, pageId } or reauth { token }.' })
        }
        if (parsed.type === 'hello') {
          if (joining || client || accountClient) return send({ type: 'error', error: 'This socket already joined a room.' })
          joining = true
          if ('scope' in parsed) {
            const joined = await this.joinAccount(socket, parsed, gone).finally(() => { joining = false })
            if (gone.left) {
              if (joined) this.leaveAccount(joined)
              return
            }
            accountClient = joined
          } else {
            const joined = await this.join(socket, parsed, gone).finally(() => { joining = false })
            if (gone.left) {
              if (joined) this.leave(joined)
              return
            }
            client = joined
          }
        } else if (!client && !accountClient) {
          send({ type: 'error', error: 'Say hello first.' })
        } else if (parsed.type === 'here') {
          if (!client) return send({ type: 'error', error: 'here is only for a course room.' })
          client.person.lessonId = parsed.lessonId
          client.person.pageId = parsed.pageId
          this.broadcast(client.courseId, { type: 'people', moved: client.person })
        } else {
          const checked = await verifyClerkToken(parsed.token, this.auth)
          const expectedUserId = client ? client.person.userId : accountClient!.userId
          if (!checked.ok || checked.caller.userId !== expectedUserId) {
            log('warn', 'live.reauth_refused', { courseId: client?.courseId, reason: checked.ok ? 'another person' : checked.reason })
            if (client) return this.drop(client, 4001, 'The new token was refused.')
            return this.dropAccount(accountClient!, 4001, 'The new token was refused.')
          }
          const expiresAt = checked.ok && checked.caller.via === 'clerk' ? checked.caller.expiresAt : undefined
          if (client) this.expireAt(client, expiresAt)
          else this.expireAccountAt(accountClient!, expiresAt)
        }
      },
      closed: () => {
        gone.left = true
        if (client) this.leave(client)
        if (accountClient) this.leaveAccount(accountClient)
      },
    }
  }

  private async joinAccount(socket: LiveSocket, hello: z.infer<typeof HelloAccount>, gone: { left: boolean }): Promise<AccountClient | undefined> {
    const checked = await verifyClerkToken(hello.token, this.auth)
    if (!checked.ok) {
      log('warn', 'live.auth_refused', { scope: 'account', reason: checked.reason })
      if (!gone.left) socket.close(4001, `Sign in again: ${checked.reason}.`)
      return undefined
    }
    if (gone.left) return undefined
    const userId = checked.caller.userId
    const client: AccountClient = { socket, clientId: randomUUID(), userId }
    const room = this.accountRooms.get(userId) ?? new Set()
    this.accountRooms.set(userId, room)
    room.add(client)
    this.expireAccountAt(client, checked.caller.via === 'clerk' ? checked.caller.expiresAt : undefined)
    if (gone.left || !room.has(client)) {
      if (room.has(client)) this.leaveAccount(client)
      return undefined
    }
    try {
      const runs = await listAccountRuns(this.db, userId, 'working')
      if (gone.left || !room.has(client)) {
        if (room.has(client)) this.leaveAccount(client)
        return undefined
      }
      socket.send(JSON.stringify({ type: 'ready', clientId: client.clientId, runs }))
      log('info', 'live.account_joined', { userId })
      return client
    } catch (error) {
      if (room.has(client)) this.leaveAccount(client)
      log('warn', 'live.join_failed', { scope: 'account', error: String(error) })
      if (!gone.left) socket.send(JSON.stringify({ type: 'error', error: 'Something went wrong while joining. Close this and try again.' }))
      return undefined
    }
  }

  private async join(socket: LiveSocket, hello: z.infer<typeof HelloCourse>, gone: { left: boolean }): Promise<Client | undefined> {
    const checked = await verifyClerkToken(hello.token, this.auth)
    if (!checked.ok) {
      log('warn', 'live.auth_refused', { courseId: hello.courseId, reason: checked.reason })
      if (!gone.left) socket.close(4001, `Sign in again: ${checked.reason}.`)
      return undefined
    }
    if (gone.left) return undefined
    const userId = checked.caller.userId
    const role = await roleOf(this.db, hello.courseId, userId)
    if (gone.left) return undefined
    const opened = role && (await readCourse(this.db, hello.courseId))
    if (!role || !opened) {
      if (!gone.left) socket.close(4004, 'There is no course with that id, or it is not shared with you.')
      return undefined
    }
    if (gone.left) return undefined
    const client: Client = {
      socket,
      courseId: hello.courseId,
      role,
      person: { clientId: randomUUID(), userId, kind: 'person' },
      held: [],
    }
    const room = this.rooms.get(hello.courseId) ?? new Set()
    this.rooms.set(hello.courseId, room)
    room.add(client)
    this.broadcast(hello.courseId, { type: 'people', joined: client.person })
    this.expireAt(client, checked.caller.via === 'clerk' ? checked.caller.expiresAt : undefined)
    const stillHere = () => !gone.left && room.has(client)
    if (!stillHere()) {
      if (room.has(client)) this.leave(client)
      return undefined
    }
    try {
      // Read again after the tab is in the room, so an edit cannot land between the read and the subscription.
      const fresh = await readCourse(this.db, hello.courseId)
      if (!stillHere() || !fresh) {
        if (room.has(client)) this.leave(client)
        if (!fresh && !gone.left) socket.close(4004, 'There is no course with that id, or it is not shared with you.')
        return undefined
      }
      const changes =
        hello.since !== undefined && hello.since < fresh.version ? await changesAfter(this.db, hello.courseId, hello.since) : []
      const activeRuns = (await listRuns(this.db, hello.courseId)).filter(r => r.status === 'working')
      if (!stillHere()) {
        if (room.has(client)) this.leave(client)
        return undefined
      }
      const held = client.held ?? []
      client.held = undefined
      const version = Math.max(fresh.version, ...changes.map(change => change.version))
      const people = [...room].map(item => item.person)
      socket.send(JSON.stringify({ type: 'ready', clientId: client.person.clientId, version, role: client.role, people, runs: activeRuns }))
      for (const change of changes) socket.send(JSON.stringify({ type: 'change', ...change }))
      const sent = new Set(changes.map(change => change.version))
      for (const data of held) {
        const message = JSON.parse(data) as { type?: string; version?: number }
        // The ready message already lists who is here. Skip a change the catch-up just sent.
        if (message.type === 'people') continue
        if (message.type === 'change' && message.version !== undefined && (sent.has(message.version) || message.version <= version)) continue
        socket.send(data)
      }
      log('info', 'live.joined', { courseId: hello.courseId, userId, role, people: room.size })
      return client
    } catch (error) {
      if (room.has(client)) this.leave(client)
      log('warn', 'live.join_failed', { courseId: hello.courseId, error: String(error) })
      if (!gone.left) socket.send(JSON.stringify({ type: 'error', error: 'Something went wrong while joining. Close this and try again.' }))
      return undefined
    }
  }

  /** The room closes a tab whose token ran out, unless it sent reauth with a fresh one. */
  private expireAt(client: Client, expiresAt: number | undefined): void {
    clearTimeout(client.expiry)
    if (!expiresAt) return
    // Same allowance as the token check. Dropping at the printed expiry would close a tab that just signed in.
    const wait = expiresAt + CLOCK_SKEW_MS - Date.now()
    if (wait <= 0) {
      this.drop(client, 4001, 'The session token expired; send reauth sooner.')
      return
    }
    client.expiry = setTimeout(() => this.drop(client, 4001, 'The session token expired; send reauth sooner.'), wait)
    client.expiry.unref()
  }

  private leave(client: Client): void {
    clearTimeout(client.expiry)
    const room = this.rooms.get(client.courseId)
    if (!room?.delete(client)) return
    if (room.size === 0) this.rooms.delete(client.courseId)
    this.broadcast(client.courseId, { type: 'people', left: client.person.clientId })
  }

  private drop(client: Client, code: number, reason: string): void {
    this.leave(client)
    client.socket.close(code, reason)
  }

  private sendTo(client: Client, data: string): void {
    if (client.held) {
      client.held.push(data)
      return
    }
    try {
      client.socket.send(data)
    } catch (error) {
      log('warn', 'live.send_failed', { courseId: client.courseId, error: String(error) })
    }
  }

  private broadcast(courseId: string, message: object): void {
    const data = JSON.stringify(message)
    for (const client of this.rooms.get(courseId) ?? []) this.sendTo(client, data)
  }

  /** After members or link access change: tell each tab its role, and close the ones that lost access. */
  private async recheck(courseId: string): Promise<void> {
    for (const client of [...(this.rooms.get(courseId) ?? [])]) {
      const role = await roleOf(this.db, courseId, client.person.userId)
      if (!role) {
        this.sendTo(client, JSON.stringify({ type: 'role', role: null }))
        this.drop(client, 4003, 'You no longer have access to this course.')
      } else if (role !== client.role) {
        client.role = role
        this.sendTo(client, JSON.stringify({ type: 'role', role }))
      }
    }
  }

  private expireAccountAt(client: AccountClient, expiresAt: number | undefined): void {
    clearTimeout(client.expiry)
    if (!expiresAt) return
    const wait = expiresAt + CLOCK_SKEW_MS - Date.now()
    if (wait <= 0) {
      this.dropAccount(client, 4001, 'The session token expired; send reauth sooner.')
      return
    }
    client.expiry = setTimeout(() => this.dropAccount(client, 4001, 'The session token expired; send reauth sooner.'), wait)
    client.expiry.unref()
  }

  private leaveAccount(client: AccountClient): void {
    clearTimeout(client.expiry)
    const room = this.accountRooms.get(client.userId)
    if (!room?.delete(client)) return
    if (room.size === 0) this.accountRooms.delete(client.userId)
  }

  private dropAccount(client: AccountClient, code: number, reason: string): void {
    this.leaveAccount(client)
    client.socket.close(code, reason)
  }

  private broadcastAccount(userId: string, message: object): void {
    const data = JSON.stringify(message)
    for (const client of this.accountRooms.get(userId) ?? []) {
      try {
        client.socket.send(data)
      } catch (error) {
        log('warn', 'live.send_failed', { userId, error: String(error) })
      }
    }
  }

  close(): void {
    for (const room of this.rooms.values()) for (const client of room) this.drop(client, 1001, 'The server is stopping.')
    for (const room of this.accountRooms.values()) for (const client of room) this.dropAccount(client, 1001, 'The server is stopping.')
    events.off('change', this.changed)
    events.off('access', this.access)
    events.off('published', this.published)
    events.off('unpublished', this.unpublished)
    events.off('run', this.runUpdated)
    events.off('course', this.courseUpdated)
    events.off('connection_revoked', this.connectionRevoked)
    events.off('publish_asked', this.publishAsked)
    events.off('presence', this.presence)
  }
}
