// The CLI result shape (DECISIONS 13, spec 05 section 6.13). With --json, stdout holds exactly
// one envelope (or newline-delimited events for long-running commands, with the envelope last).
// The MCP server and tests call the same functions and get the same object.
import type { Diagnostic } from './diagnostics.ts'

export const CLI_SCHEMA = 'syntax.cli/1' as const

export type CliCommand = 'create' | 'dev' | 'check' | 'test' | 'build'

export interface CliEnvelope<Data = unknown> {
  schema: typeof CLI_SCHEMA
  command: CliCommand
  /** False when any diagnostic is an error. */
  ok: boolean
  durationMs: number
  data: Data
  diagnostics: Diagnostic[]
}

/** 0 success, 1 the command ran and found problems, 2 usage error, 3 environment problem, 130 interrupted. */
export type CliExitCode = 0 | 1 | 2 | 3 | 130
