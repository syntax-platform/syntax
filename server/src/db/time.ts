// Exact millisecond conversion between Postgres timestamptz (Date) and JSON API epoch-ms numbers.

export const toMs = (value: Date): number => value.getTime()

export const toMsOrNull = (value: Date | null | undefined): number | null =>
  value ? value.getTime() : null

export const fromMs = (ms: number): Date => new Date(ms)

export const fromMsOrNull = (ms: number | null | undefined): Date | null =>
  typeof ms === 'number' && Number.isFinite(ms) ? new Date(ms) : null
