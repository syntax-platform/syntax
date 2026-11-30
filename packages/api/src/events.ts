// SyntaxEvent: the one structured log line (spec 08 section 6.1, DECISIONS 46). Every line is
// self-contained: a single copied line tells an agent which Syntax, which session and which
// extension. Content (answers, lesson text, names, emails, full URLs) never goes in an event.
import type { MessageCode } from './messages.ts'

export type EventLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal'

export type EventPhase =
  | 'boot' | 'install' | 'read' | 'validate' | 'resolve' | 'load' | 'evaluate'
  | 'activate' | 'render' | 'command' | 'grade' | 'deactivate' | 'uninstall' | 'storage'
  | 'check' | 'test' | 'build' | 'dev'

/** Scalars and short arrays only, so every line stays greppable and cannot carry content. */
export type EventData = Record<string, string | number | boolean | null | Array<string | number>>

export interface SyntaxEvent {
  /** Set by the log; unique within a session, kept through folding. */
  id: string
  /** ISO 8601 UTC with milliseconds. */
  time: string
  level: EventLevel
  /** A name from HOST_EVENTS, or "extension.log" for ctx.log lines. */
  event: HostEvent | 'extension.log'
  source: 'syntax' | 'extension' | 'cli'
  syntaxVersion: string
  /** Random per page load, for example "s_k3x9a2". */
  session: string
  extensionId?: string
  extensionVersion?: string
  phase?: EventPhase
  durationMs?: number
  /** Required for warn, error and fatal. */
  code?: MessageCode
  /** One human line, at most 200 characters. */
  message?: string
  cause?: {
    name: string
    message: string
    stack?: string
    owner?: { extensionId: string; confidence: 'certain' | 'likely' }
  }
  /** Required for error and fatal. */
  hint?: string
  data?: EventData
  /** Present when repeats within 60 seconds were folded into this event. */
  count?: number
  lastTime?: string
}

/**
 * Every host event name. Names read <subject>.<object>.<outcome> with a past-tense outcome
 * (spec 08 section 6.2). The logger only accepts these, so a typo fails the build.
 */
export const HOST_EVENTS = [
  'app.started',
  'app.error.found',
  'boot.ready',
  'boot.previous-start.found',
  'safe-mode.entered',
  'safe-mode.exited',
  'extension.install.succeeded',
  'extension.install.failed',
  'extension.uninstall.succeeded',
  'extension.load.failed',
  'extension.activate.started',
  'extension.activate.succeeded',
  'extension.activate.failed',
  'extension.activate.slow',
  'extension.deactivate.succeeded',
  'extension.cleanup.failed',
  'extension.render.failed',
  'extension.command.failed',
  'extension.paused',
  'contribution.register.refused',
  'command.run.failed',
  'lesson.open.failed',
  'lesson.completed',
  'block.grade.failed',
  'block.state.refused',
  'storage.open.failed',
  'storage.write.failed',
  'log.rate-limited',
] as const

export type HostEvent = (typeof HOST_EVENTS)[number]

const NAME = /^[a-z]+(?:-[a-z]+)*(?:\.[a-z]+(?:-[a-z]+)*){1,2}$/

/** Checks the naming rule. Used by the catalogue test over HOST_EVENTS. */
export function isWellFormedEventName(name: string): boolean {
  return NAME.test(name)
}
