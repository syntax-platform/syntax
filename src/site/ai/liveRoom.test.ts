import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openAccountLiveRoom, openLiveRoom } from './liveRoom'

vi.mock('../core/auth/sessionToken', () => ({
  getSessionToken: vi.fn(async () => 'test-token'),
}))

class FakeWebSocket {
  static instances: FakeWebSocket[] = []
  static OPEN = 1
  readyState = FakeWebSocket.OPEN
  sent: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  closed = false

  constructor(public readonly url: string) {
    FakeWebSocket.instances.push(this)
  }

  send(data: string) {
    this.sent.push(data)
  }

  close() {
    this.closed = true
    this.onclose?.({ code: 1000 })
  }

  emitOpen() {
    this.onopen?.()
  }

  emitMessage(payload: object) {
    this.onmessage?.({ data: JSON.stringify(payload) })
  }
}

beforeEach(() => {
  FakeWebSocket.instances = []
  vi.stubEnv('VITE_SYNTAX_SERVER_URL', 'https://api.syntax1.one')
  vi.stubGlobal('WebSocket', FakeWebSocket)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('liveRoom WebSocket deduplication', () => {
  it('shares one account WebSocket across multiple subscribers and closes it when all leave', async () => {
    const firstMessages: string[] = []
    const secondMessages: string[] = []
    const firstLive: boolean[] = []
    const secondLive: boolean[] = []

    const a = openAccountLiveRoom({
      message: msg => firstMessages.push(msg.type),
      live: live => firstLive.push(live),
    })
    const b = openAccountLiveRoom({
      message: msg => secondMessages.push(msg.type),
      live: live => secondLive.push(live),
    })

    await Promise.resolve()
    await Promise.resolve()
    expect(FakeWebSocket.instances).toHaveLength(1)

    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()
    socket.emitMessage({ type: 'ready', clientId: 'c1', runs: [] })
    socket.emitMessage({
      type: 'course',
      courseId: 'course-1',
      version: 2,
      kind: 'edit',
      status: 'draft',
      lastAi: 'Claude',
    })

    expect(firstLive).toEqual([true])
    expect(secondLive).toEqual([true])
    expect(firstMessages).toEqual(['ready', 'course'])
    expect(secondMessages).toEqual(['ready', 'course'])

    // A late subscriber gets live(true) immediately without opening a second socket.
    const lateLive: boolean[] = []
    const c = openAccountLiveRoom({ message: () => {}, live: live => lateLive.push(live) })
    expect(FakeWebSocket.instances).toHaveLength(1)
    expect(lateLive).toEqual([true])

    a.close()
    b.close()
    expect(socket.closed).toBe(false)
    c.close()
    expect(socket.closed).toBe(true)
  })

  it('shares one course WebSocket per courseId across multiple subscribers', async () => {
    const aMsgs: string[] = []
    const bMsgs: string[] = []

    const a = openLiveRoom('course-42', { message: msg => aMsgs.push(msg.type), live: () => {} })
    const b = openLiveRoom('course-42', { message: msg => bMsgs.push(msg.type), live: () => {} })

    await Promise.resolve()
    await Promise.resolve()
    expect(FakeWebSocket.instances).toHaveLength(1)

    const socket = FakeWebSocket.instances[0]!
    socket.emitOpen()
    socket.emitMessage({ type: 'ready', clientId: 'c1', version: 3, people: [] })

    expect(aMsgs).toEqual(['ready'])
    expect(bMsgs).toEqual(['ready'])

    a.close()
    expect(socket.closed).toBe(false)
    b.close()
    expect(socket.closed).toBe(true)
  })
})
