// The live rooms: one per course. A tab says hello with its Clerk token and the version it has,
// gets `ready` and any changes it missed, then hears every change, who is where, and role changes.
// Edits never travel over the socket: every writer uses the same HTTP and MCP door, and the room
// only announces what committed.
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { AuthConfig } from './auth.ts'
import { CLOCK_SKEW_MS, verifyClerkToken } from './auth.ts'
import { changesAfter, events, readCourse, roleOf, type Change, type Role } from './courses.ts'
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

const Hello = z.object({ type: z.literal('hello'), token: z.string(), courseId: z.string(), since: z.number().int().min(0).optional() })
const Here = z.object({ type: z.literal('here'), lessonId: z.string().max(64).optional(), pageId: z.string().max(64).optional() })
const Reauth = z.object({ type: z.literal('reauth'), token: z.string() })
const Message = z.discriminatedUnion('type', [Hello, Here, Reauth])

export class Live {
  private rooms = new Map<string, Set<Client>>()
  private readonly db: Db
  private readonly auth: AuthConfig

  constructor(db: Db, auth: AuthConfig) {
    this.db = db
    this.auth = auth
    events.on('change', this.changed)
    events.on('access', this.access)
    events.on('published', this.published)
  }

  private changed = (id: string, change: Change) => this.broadcast(id, { type: 'change', ...change })
  private published = (id: string, version: number) => this.broadcast(id, { type: 'published', version })
  private access = (id: string) => {
    void this.recheck(id).catch(error => {
      log('warn', 'live.recheck_failed', { courseId: id, error: String(error) })
      for (const client of this.rooms.get(id) ?? []) this.drop(client, 1011, 'Please reopen this course.')
    })
  }

  /** Attach a socket. Returns the handlers its transport calls. */
  connect(socket: LiveSocket): { message(data: string): Promise<void>; closed(): void } {
    let client: Client | undefined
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
          return send({ type: 'error', error: 'Messages are JSON: hello { token, courseId, since }, here { lessonId, pageId } or reauth { token }.' })
        }
        if (parsed.type === 'hello') {
          if (joining || client) return send({ type: 'error', error: 'This socket already joined a course.' })
          joining = true
          const joined = await this.join(socket, parsed, gone).finally(() => { joining = false })
          if (gone.left) {
            if (joined) this.leave(joined)
            return
          }
          client = joined
        } else if (!client) {
          send({ type: 'error', error: 'Say hello first.' })
        } else if (parsed.type === 'here') {
          client.person.lessonId = parsed.lessonId
          client.person.pageId = parsed.pageId
          this.broadcast(client.courseId, { type: 'people', moved: client.person })
        } else {
          const checked = await verifyClerkToken(parsed.token, this.auth)
          if (!checked.ok || checked.caller.userId !== client.person.userId) {
            log('warn', 'live.reauth_refused', { courseId: client.courseId, reason: checked.ok ? 'another person' : checked.reason })
            return this.drop(client, 4001, 'The new token was refused.')
          }
          this.expireAt(client, checked.ok && checked.caller.via === 'clerk' ? checked.caller.expiresAt : undefined)
        }
      },
      closed: () => {
        gone.left = true
        if (client) this.leave(client)
      },
    }
  }

  private async join(socket: LiveSocket, hello: z.infer<typeof Hello>, gone: { left: boolean }): Promise<Client | undefined> {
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
      if (!stillHere()) {
        if (room.has(client)) this.leave(client)
        return undefined
      }
      const held = client.held ?? []
      client.held = undefined
      const version = Math.max(fresh.version, ...changes.map(change => change.version))
      const people = [...room].map(item => item.person)
      socket.send(JSON.stringify({ type: 'ready', clientId: client.person.clientId, version, role: client.role, people }))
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

  close(): void {
    for (const room of this.rooms.values()) for (const client of room) this.drop(client, 1001, 'The server is stopping.')
    events.off('change', this.changed)
    events.off('access', this.access)
    events.off('published', this.published)
  }
}
