/* The course routes (server/courses.ts). Mounted beside the canvas routes, behind the same
   sign-in gate; each request is one journal transaction, so a refused or failed change writes
   nothing. Roles are the canvas's: reading a course needs view, changing it needs edit. */
import type express from 'express'
import { listOps } from '@syntax-platform/course'
import type { Actor, Canvas } from '../shared/types.ts'
import type { CanvasRole } from '../shared/canvasRole.ts'
import { applyCourseOps, courseChangesAfter, createCourse, kinds, readCourse } from './courses.ts'
import { listedCanvasesFor } from './access.ts'
import { store } from './store.ts'

export interface CourseRouteHelpers {
  requireCanvas(req: express.Request, res: express.Response, canvasId: string, need: CanvasRole): Promise<Canvas | null>
  userActor(req: express.Request): Actor
  newCanvasHome(req: express.Request, res: express.Response): { workspaceId?: string } | null
}

export function mountCourseRoutes(app: express.Express, helpers: CourseRouteHelpers): void {
  /* what a course may be made of: the operations and the page kinds, for people and AIs alike */
  app.get('/api/courses/reference', (_req, res) => {
    res.json({ ops: listOps(), kinds: kinds.list().map((kind) => ({ kind: kind.kind, purpose: kind.purpose })) })
  })

  app.post('/api/courses', async (req, res) => {
    const place = helpers.newCanvasHome(req, res)
    if (!place) return
    const made = await createCourse(req.body?.course, { userId: req.user!.id, ...place }, helpers.userActor(req))
    if (!made.ok) return res.status(made.status).json({ error: made.fix })
    res.status(201).json({ canvasId: made.canvasId, version: made.version, course: made.course })
  })

  app.get('/api/courses/:id', async (req, res) => {
    if (!(await helpers.requireCanvas(req, res, req.params.id, 'view'))) return
    const read = await readCourse(req.params.id)
    if (!read.ok) return res.status(read.status).json({ error: read.reason })
    res.json({ version: read.version, course: read.course })
  })

  /* the changes after a version, oldest first, for a client, the AI or the CLI to catch up */
  app.get('/api/courses/:id/changes', async (req, res) => {
    if (!(await helpers.requireCanvas(req, res, req.params.id, 'view'))) return
    const raw = req.query.after ?? '0'
    const after = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN
    if (!Number.isSafeInteger(after)) {
      console.warn(`[courses] refused changes?after=${String(raw)} on ${req.params.id}`)
      return res.status(400).json({ error: 'after must be a version number, like ?after=3.' })
    }
    const read = await courseChangesAfter(req.params.id, after)
    if (!read.ok) return res.status(read.status).json({ error: read.reason })
    res.json({ version: read.version, changes: read.changes })
  })

  app.post('/api/courses/:id/ops', async (req, res) => {
    if (!(await helpers.requireCanvas(req, res, req.params.id, 'edit'))) return
    const base = req.body?.baseVersion
    if (base !== undefined && !Number.isSafeInteger(base))
      return res
        .status(400)
        .json({ error: 'baseVersion must be a whole number: the version the ops were made against.' })
    const done = await applyCourseOps(req.params.id, req.body?.ops, helpers.userActor(req), base)
    if (!done.ok) return res.status(done.status).json({ error: done.fix })
    res.json({ version: done.version, course: done.course, undo: done.undo })
  })

  /* the signed-in person's courses, newest change first: the Canvas home's covers */
  app.get('/api/courses', async (req, res) => {
    const courses = []
    for (const { meta } of await listedCanvasesFor(req.user!.id)) {
      const canvas = store.getCanvas(meta.id) ?? (await store.loadPages(meta.id, []))
      if (!canvas?.course) continue
      courses.push({ canvasId: meta.id, name: meta.name, course: canvas.course, updatedAt: meta.updatedAt })
    }
    res.json({ courses })
  })
}
