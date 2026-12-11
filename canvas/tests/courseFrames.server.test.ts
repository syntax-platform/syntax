import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import { Client, startServer, type Server } from './harness.ts'
import { pageFromFrameHtml } from '../shared/coursePages.ts'

/**
 * Syntax courses in Canvas against the REAL server (plan/design/foundation.md, F1): a course is a
 * canvas, its lessons are pages and its course pages frames holding the page's JSON; the course
 * core's operations are the only way they change, and a change reaches the room at once.
 */

let server: Server

beforeAll(async () => {
  server = await startServer()
}, 70_000)

afterAll(() => server?.stop())

const COURSE = {
  schemaVersion: 1,
  kind: 'course',
  id: 'slopes',
  name: 'Slopes',
  subject: 'Math',
  levelSize: 4,
  lessons: [
    {
      id: 'rise-over-run',
      name: 'Rise Over Run',
      pages: [
        {
          id: 'intro',
          kind: 'text',
          input: { title: 'Rise over run', body: 'A slope says how far a line climbs. </script><b>not markup</b>  ' },
        },
        {
          id: 'which',
          kind: 'choose-one',
          input: {
            prompt: 'Which line is steeper?',
            choices: [
              { id: 'a', label: 'Climbs 2 per step' },
              { id: 'b', label: 'Climbs 1 per step' },
            ],
            answer: 'a',
          },
        },
      ],
    },
  ],
}

type Frame = { id: string; name: string; html: string; x: number; pageId?: string }

/** Every room message the socket receives, kept for the test to look through. */
function listen(
  client: Client,
  canvasId: string,
): Promise<{ messages: { type: string; frame?: Frame }[]; close(): void }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${server.port}/ws`, { headers: { Cookie: client.header() } })
    const messages: { type: string; frame?: Frame }[] = []
    ws.on('open', () =>
      ws.send(JSON.stringify({ type: 'join', canvasId, clientId: `t-${Math.random()}`, name: 't', kind: 'user' })),
    )
    ws.on('message', (data) => {
      const message = JSON.parse(String(data))
      messages.push(message)
      if (message.type === 'init') resolve({ messages, close: () => ws.close() })
    })
    ws.on('error', reject)
  })
}

async function until<T>(read: () => T | undefined, ms = 5000): Promise<T> {
  const end = Date.now() + ms
  for (;;) {
    const value = read()
    if (value !== undefined) return value
    if (Date.now() > end) throw new Error('timed out waiting')
    await new Promise((r) => setTimeout(r, 25))
  }
}

describe('Syntax courses in Canvas', () => {
  let client: Client
  let canvasId: string

  beforeAll(async () => {
    client = new Client(server)
    await client.signUp('author@test.dev', 'Author')
    const made = await client.post('/api/courses', { course: COURSE })
    expect(made.status).toBe(201)
    canvasId = (await made.json()).canvasId
  })

  it('reads back exactly the course it was made from, markup-looking text included', async () => {
    const read = await (await client.get(`/api/courses/${canvasId}`)).json()
    expect(read.course).toEqual(COURSE)
  })

  it('stores a lesson as a page and each course page as a frame in order', async () => {
    const canvas = await (await client.get(`/api/canvases/${canvasId}`)).json()
    expect(canvas.name).toBe('Slopes')
    expect(canvas.pages.map((p: { name: string; lessonId?: string }) => [p.name, p.lessonId])).toEqual([
      ['Rise Over Run', 'rise-over-run'],
    ])
    const frames = (canvas.frames as Frame[]).sort((a, b) => a.x - b.x)
    expect(frames.map((f) => f.name)).toEqual(['intro', 'which'])
    const first = pageFromFrameHtml(frames[0]!.html)
    expect(first.ok && first.page.id).toBe('intro')
    expect(frames[0]!.html).not.toContain('</script><b>')
  })

  it('applies an operation and the room hears the changed frame at once', async () => {
    const room = await listen(client, canvasId)
    try {
      const res = await client.post(`/api/courses/${canvasId}/ops`, {
        ops: [{ op: 'course.rename', args: { name: 'Steepness' } }],
      })
      expect(res.status).toBe(200)
      await until(() => room.messages.find((m) => m.type === 'canvas:renamed'))
      const read = await (await client.get(`/api/courses/${canvasId}`)).json()
      expect(read.course.name).toBe('Steepness')
    } finally {
      room.close()
    }
  })

  it('changes a page and the room gets that frame with the new page in it', async () => {
    const room = await listen(client, canvasId)
    try {
      const res = await client.post(`/api/courses/${canvasId}/ops`, {
        ops: [
          {
            op: 'page.set',
            args: {
              lessonId: 'rise-over-run',
              pageId: 'intro',
              kind: 'text',
              input: { title: 'Slope', body: 'Changed live.' },
            },
          },
        ],
      })
      expect(res.status).toBe(200)
      const updated = await until(() =>
        room.messages.find((m) => m.type === 'frame:updated' && m.frame?.name === 'intro'),
      )
      const page = pageFromFrameHtml(updated.frame!.html)
      expect(page.ok && page.page.input).toEqual({ title: 'Slope', body: 'Changed live.' })
      /* only the page that changed was written */
      expect(room.messages.filter((m) => m.type === 'frame:updated').map((m) => m.frame?.name)).toEqual(['intro'])
    } finally {
      room.close()
    }
  })

  it('adds a lesson as a new page of the canvas, with its course pages', async () => {
    const res = await client.post(`/api/courses/${canvasId}/ops`, {
      ops: [
        {
          op: 'lesson.add',
          args: {
            id: 'steeper',
            name: 'Steeper Lines',
            firstPage: { id: 'steeper-intro', kind: 'text', input: { body: 'Steeper climbs faster.' } },
          },
        },
      ],
    })
    expect(res.status).toBe(200)
    const read = await (await client.get(`/api/courses/${canvasId}`)).json()
    expect(
      read.course.lessons.map((l: { id: string; pages: { id: string }[] }) => [l.id, l.pages.map((p) => p.id)]),
    ).toEqual([
      ['rise-over-run', ['intro', 'which']],
      ['steeper', ['steeper-intro']],
    ])
  })

  it('refuses an operation that would break the course, and writes nothing', async () => {
    const before = await (await client.get(`/api/courses/${canvasId}`)).json()
    const res = await client.post(`/api/courses/${canvasId}/ops`, { ops: [{ op: 'no.such.op', args: {} }] })
    expect(res.status).toBe(422)
    expect((await res.json()).error).toMatch(/no operation "no.such.op"/)
    const after = await (await client.get(`/api/courses/${canvasId}`)).json()
    expect(after.course).toEqual(before.course)
  })

  it('refuses a raw HTML write to a course page', async () => {
    const canvas = await (await client.get(`/api/canvases/${canvasId}`)).json()
    const frame = (canvas.frames as Frame[])[0]!
    const res = await client.patch(`/api/frames/${frame.id}`, { html: '<p>hand written</p>' })
    expect(res.status).toBe(409)
    expect((await res.json()).error).toMatch(/course operations/)
    const again = await (await client.get(`/api/canvases/${canvasId}`)).json()
    expect((again.frames as Frame[]).find((f) => f.id === frame.id)!.html).toBe(frame.html)
  })

  it('counts versions and keeps every change in order', async () => {
    const before = await (await client.get(`/api/courses/${canvasId}`)).json()
    const res = await client.post(`/api/courses/${canvasId}/ops`, {
      ops: [{ op: 'course.rename', args: { name: 'Slopes Again' } }],
    })
    expect(res.status).toBe(200)
    expect((await res.json()).version).toBe(before.version + 1)
    const log = await (await client.get(`/api/courses/${canvasId}/changes?after=0`)).json()
    expect(log.version).toBe(before.version + 1)
    expect(log.changes.map((c: { version: number }) => c.version)).toEqual(
      Array.from({ length: before.version + 1 }, (_, i) => i + 1),
    )
    expect(log.changes[0].ops[0].op).toBe('course.create')
    expect(log.changes.at(-1).ops).toEqual([{ op: 'course.rename', args: { name: 'Slopes Again' } }])
    const tail = await (await client.get(`/api/courses/${canvasId}/changes?after=${before.version}`)).json()
    expect(tail.changes.map((c: { version: number }) => c.version)).toEqual([before.version + 1])
    expect((await client.get(`/api/courses/${canvasId}/changes?after=soon`)).status).toBe(400)
  })

  it('leaves the version and the log alone when an op is refused', async () => {
    const before = await (await client.get(`/api/courses/${canvasId}/changes`)).json()
    const res = await client.post(`/api/courses/${canvasId}/ops`, { ops: [{ op: 'no.such.op', args: {} }] })
    expect(res.status).toBe(422)
    const after = await (await client.get(`/api/courses/${canvasId}/changes`)).json()
    expect(after).toEqual(before)
  })

  it('refuses ops made against an older version', async () => {
    const { version } = await (await client.get(`/api/courses/${canvasId}`)).json()
    const res = await client.post(`/api/courses/${canvasId}/ops`, {
      baseVersion: version - 1,
      ops: [{ op: 'course.rename', args: { name: 'Stale' } }],
    })
    expect(res.status).toBe(409)
    expect((await (await client.get(`/api/courses/${canvasId}`)).json()).version).toBe(version)
  })

  it('keeps page order when a frame is moved on the canvas', async () => {
    const before = await (await client.get(`/api/courses/${canvasId}`)).json()
    const canvas = await (await client.get(`/api/canvases/${canvasId}`)).json()
    const intro = (canvas.frames as Frame[]).find((f) => f.name === 'intro')!
    const moved = await client.patch(`/api/frames/${intro.id}`, { x: 5000, y: 0 })
    expect(moved.status).toBe(200)
    const after = await (await client.get(`/api/courses/${canvasId}`)).json()
    expect(after.course).toEqual(before.course)
    expect(after.version).toBe(before.version)
  })

  it('lands two changes sent at once, one version each', async () => {
    const { version } = await (await client.get(`/api/courses/${canvasId}`)).json()
    const [a, b] = await Promise.all([
      client.post(`/api/courses/${canvasId}/ops`, { ops: [{ op: 'course.rename', args: { name: 'One' } }] }),
      client.post(`/api/courses/${canvasId}/ops`, { ops: [{ op: 'course.rename', args: { name: 'Two' } }] }),
    ])
    expect([a.status, b.status]).toEqual([200, 200])
    const versions = [(await a.json()).version, (await b.json()).version].sort((x, y) => x - y)
    expect(versions).toEqual([version + 1, version + 2])
    const log = await (await client.get(`/api/courses/${canvasId}/changes?after=${version}`)).json()
    expect(log.changes.map((c: { ops: { args: { name: string } }[] }) => c.ops[0]!.args.name).sort()).toEqual([
      'One',
      'Two',
    ])
  })

  it('refuses a course the core finds a problem in', async () => {
    const res = await client.post('/api/courses', { course: { ...COURSE, id: 'Not An Id' } })
    expect(res.status).toBe(422)
    expect((await res.json()).error).toMatch(/lowercase/)
  })
})

describe('the course list', () => {
  it('lists only the signed-in person\'s courses, not their design canvases or anyone else\'s', async () => {
    const mine = new Client(server)
    await mine.signUp('lister@test.dev', 'Lister')
    const other = new Client(server)
    await other.signUp('stranger@test.dev', 'Stranger')
    const made = await (await mine.post('/api/courses', { course: { ...COURSE, id: 'listed' } })).json()
    await mine.post('/api/canvases', { name: 'A design' })
    await other.post('/api/courses', { course: { ...COURSE, id: 'theirs' } })
    const res = await mine.get('/api/courses')
    expect(res.status).toBe(200)
    const { courses } = await res.json()
    expect(courses.map((c: { canvasId: string }) => c.canvasId)).toEqual([made.canvasId])
    expect(courses[0].course.id).toBe('listed')
  })
})
