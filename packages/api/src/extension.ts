// The extension entry point and context (DECISIONS 1, 2 revised, 46, G11; spec 01 section 7.2,
// spec 02 section 5.1). This is the S0.5 slice: courses, blocks, screens, commands and log.
// Later stages add to ExtensionContext; nothing here changes meaning.
//
//   export default defineExtension({
//     activate(ctx) {
//       ctx.blocks.register(numberDial)
//     },
//   })
//
// Everything registered through ctx is removed automatically when the extension stops.
import type { ComponentType } from 'react'
import type { Course, Lesson, RegisteredBlock } from '@syntax/lesson'
import type { ExtensionId } from './ids.ts'
import type { SyntaxManifest } from './manifest.ts'

/** Returned by every register call. Disposing early is allowed; the host disposes the rest on stop. */
export interface Registration {
  readonly id: string
  dispose(): void
}

/** Scalars only, so log lines stay greppable and never carry content (spec 08 section 6.6). */
export type LogFields = Record<string, string | number | boolean | null>

/** One structured logger per extension (DECISIONS 46). Lines appear in the extension's Log tab. */
export interface ExtensionLogger {
  debug(message: string, fields?: LogFields): void
  info(message: string, fields?: LogFields): void
  warn(message: string, fields?: LogFields): void
  error(message: string, fields?: LogFields): void
}

/** A course: the outline plus one loader per lesson id. `syntax build` writes this registration. */
export interface CourseRegistration {
  course: Course
  lessons: Record<string, () => Promise<{ default: Lesson }>>
}

export interface ScreenRegistration {
  title: string
  /** Rendered at #/x/<extension id>/<path>, inside the extension's error boundary. */
  component: ComponentType
}

export interface CommandRegistration {
  title: string
  run(): void | Promise<void>
}

export interface ExtensionContext {
  readonly id: ExtensionId
  readonly version: string
  readonly manifest: Readonly<SyntaxManifest>
  /** Aborted when the extension starts stopping. Pass it to fetch and long work. */
  readonly signal: AbortSignal
  readonly log: ExtensionLogger

  /** Only for kind "course": one course per extension, registered under the extension id. */
  readonly courses: { register(course: CourseRegistration): Registration }
  /** Registered as "<extension id>:<block id>". */
  readonly blocks: { register(block: RegisteredBlock): Registration }
  readonly screens: { register(path: string, screen: ScreenRegistration): Registration }
  readonly commands: { register(path: string, command: CommandRegistration): Registration }

  /** A URL for a file in the package (asset access is async, DECISIONS G11). */
  asset(path: string): Promise<string>
  /** Runs a cleanup when the extension stops. Returns a function that runs it early. */
  onStop(cleanup: () => void | Promise<void>): () => void
}

/** Data migrations the host runs before activate (DECISIONS 12). Reserved; not used in S0.5. */
export interface ExtensionData {
  version: number
  migrations?: Record<number, (data: unknown) => unknown | Promise<unknown>>
}

export interface ExtensionDefinition {
  activate(ctx: ExtensionContext): void | Promise<void>
  data?: ExtensionData
}

/** The entry point. main.js default-exports the result. */
export function defineExtension(definition: ExtensionDefinition): ExtensionDefinition {
  return definition
}
