// The line between Syntax and Syntax Canvas (N56, part 3). Canvas is its own program (AGPL, with a
// server), opened in a full-window layer over Syntax. The two talk only through these few messages,
// each checked; anything else is logged and ignored.
import { z } from 'zod'

export const CANVAS_PROTOCOL = 1

/** Where Canvas is served for this build, or null when this build has no Canvas. */
export function canvasUrl(): string | null {
  const raw = (import.meta.env?.VITE_SYNTAX_CANVAS_URL ?? '').trim()
  if (!raw) return null
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

/** What Canvas may say to Syntax. */
export const FromCanvas = z.discriminatedUnion('type', [
  z.object({ type: z.literal('canvas.ready'), protocol: z.literal(CANVAS_PROTOCOL) }).strict(),
  z.object({ type: z.literal('canvas.back') }).strict(),
  /** A course Canvas saved, in the course core's format. Syntax checks it again before adding it. */
  z.object({ type: z.literal('course.saved'), course: z.record(z.string(), z.unknown()) }).strict(),
])
export type FromCanvasMessage = z.infer<typeof FromCanvas>

/** What Syntax says to Canvas. */
export type ToCanvasMessage =
  | {
      type: 'syntax.hello'
      protocol: typeof CANVAS_PROTOCOL
      theme: 'light' | 'dark'
      intent: CanvasIntent
      /** One id per opening of the layer: Canvas acts on the intent once per opening, even across a reload inside it. */
      opening: string
    }
  | { type: 'theme.changed'; theme: 'light' | 'dark' }

/** Why Canvas was opened: a new course, one course to change, or to connect an AI that makes courses. */
export type CanvasIntent = { kind: 'new-course' } | { kind: 'edit-course'; courseId: string } | { kind: 'connect-ai' }

export type ReadResult = { ok: true; message: FromCanvasMessage } | { ok: false; reason: string }

/** Read one message event. Only Canvas's own origin is heard. */
export function readCanvasMessage(event: { origin: string; data: unknown }, expectedOrigin: string): ReadResult {
  if (event.origin !== expectedOrigin) return { ok: false, reason: `from another origin (${event.origin})` }
  const parsed = FromCanvas.safeParse(event.data)
  if (!parsed.success) {
    const type = event.data && typeof event.data === 'object' ? (event.data as { type?: unknown }).type : undefined
    return { ok: false, reason: `not a message Syntax knows (${typeof type === 'string' ? type : 'no type'})` }
  }
  return { ok: true, message: parsed.data }
}

/** A fresh id for one opening of the Canvas layer. */
export function newOpeningId(): string {
  const random = globalThis.crypto?.randomUUID?.()
  return random ?? `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
