import { useEffect, useState } from 'react'

/** Set in sessionStorage: what was open, chosen or half typed on the screen, for a refresh only. */
export const KEPT_KEY = 'syntax.kept.v1'

/** This visit is a refresh of the one before it, in the same tab. */
export const isRefresh: boolean = (() => {
  if (typeof performance === 'undefined') return false
  const entry = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  return entry?.type === 'reload'
})()

const values: Record<string, unknown> = (() => {
  try {
    return isRefresh ? (JSON.parse(sessionStorage.getItem(KEPT_KEY) ?? '{}') as Record<string, unknown>) : {}
  } catch {
    return {}
  }
})()

/** Writes it all down, as the page is left (refresh.ts). */
export function saveKept(): void {
  try {
    sessionStorage.setItem(KEPT_KEY, JSON.stringify(values))
  } catch {
    // Site data is blocked: a refresh starts the page as new.
  }
}

export function readKept<T>(name: string, start: T): T {
  return name in values ? (values[name] as T) : start
}

export function keep(name: string, value: unknown): void {
  values[name] = value
}

/** State that is still there after a refresh, and starts as new on any other visit. */
export function useKept<T>(name: string, start: T) {
  const [value, setValue] = useState<T>(() => readKept(name, start))
  useEffect(() => keep(name, value), [name, value])
  return [value, setValue] as const
}
