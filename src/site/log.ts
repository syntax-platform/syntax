export type LogLevel = 'info' | 'warn' | 'error'

export interface LogEntry {
  ts: string
  level: LogLevel
  scope: string
  event: string
  message: string
  data?: Record<string, unknown>
}

export function log(
  level: LogLevel,
  scope: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
): LogEntry {
  const entry: LogEntry = {
    ts: new Date().toISOString(),
    level,
    scope,
    event,
    message,
    ...(data && Object.keys(data).length > 0 ? { data } : {}),
  }

  const line = JSON.stringify(entry)
  if (level === 'error') {
    console.error(line)
  } else if (level === 'warn') {
    console.warn(line)
  } else {
    console.info(line)
  }

  return entry
}

export function logInfo(
  scope: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
): LogEntry {
  return log('info', scope, event, message, data)
}

export function logWarn(
  scope: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
): LogEntry {
  return log('warn', scope, event, message, data)
}

export function logError(
  scope: string,
  event: string,
  message: string,
  data?: Record<string, unknown>,
): LogEntry {
  return log('error', scope, event, message, data)
}
