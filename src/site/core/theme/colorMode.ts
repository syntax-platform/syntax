import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { logWarn } from '../log'

export type ColorModePreference = 'system' | 'light' | 'dark'
export type ResolvedColorMode = 'light' | 'dark'

const SITE_COLOR_MODE_KEY = 'syntax.color-mode.v1'

function getSystemColorMode(): ResolvedColorMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function readColorModePreference(): ColorModePreference {
  try {
    const saved = localStorage.getItem(SITE_COLOR_MODE_KEY)
    if (saved === 'system' || saved === 'light' || saved === 'dark') {
      return saved
    }
  } catch (err) {
    logWarn('theme', 'theme.storage_read_failed', 'Could not read saved color mode preference.', {
      error: err instanceof Error ? err.message : String(err),
    })
  }
  return 'system'
}

export function resolveColorMode(pref: ColorModePreference): ResolvedColorMode {
  if (pref === 'light' || pref === 'dark') return pref
  return getSystemColorMode()
}

/** The phone's own strip over the page is one with what is under it: the sky's bar (--sx-notch), or in a hand a page (--sx-bg). */
export function paintStrip(on?: 'sky' | 'page'): void {
  const root = document.documentElement
  if (on) root.dataset.strip = on
  const dark = root.dataset.strip === 'page' ? '#111215' : '#0d0a26'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', root.dataset.theme === 'dark' ? dark : '#ffffff')
}

export function applyColorMode(pref: ColorModePreference): ResolvedColorMode {
  const resolved = resolveColorMode(pref)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved
    document.documentElement.dataset.colorMode = pref
    document.documentElement.style.colorScheme = resolved
    paintStrip()
  }
  return resolved
}

export function writeColorModePreference(next: ColorModePreference): boolean {
  applyColorMode(next)
  try {
    localStorage.setItem(SITE_COLOR_MODE_KEY, next)
    return true
  } catch (err) {
    logWarn('theme', 'theme.storage_write_failed', 'Could not save color mode preference.', {
      preference: next,
      error: err instanceof Error ? err.message : String(err),
    })
    return false
  }
}

export function useColorMode(): {
  preference: ColorModePreference
  resolved: ResolvedColorMode
  setPreference: (next: ColorModePreference) => boolean
} {
  const [preference, setPreferenceState] = useState<ColorModePreference>(readColorModePreference)
  const [resolved, setResolved] = useState<ResolvedColorMode>(() => resolveColorMode(preference))

  useEffect(() => {
    setResolved(applyColorMode(preference))
  }, [preference])

  useEffect(() => {
    if (preference !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      setResolved(applyColorMode('system'))
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [preference])

  const setPreference = useCallback((next: ColorModePreference) => {
    setPreferenceState(next)
    setResolved(applyColorMode(next))
    return writeColorModePreference(next)
  }, [])

  return { preference, resolved, setPreference }
}

/** The light or dark the page is wearing right now, read from <html data-theme>. For what is drawn on a canvas. */
export function useShownTheme(): ResolvedColorMode {
  return useSyncExternalStore(watchShownTheme, readShownTheme, () => 'light')
}

function readShownTheme(): ResolvedColorMode {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

const themeWatchers = new Set<() => void>()
let themeObserver: MutationObserver | null = null

/** One observer for the whole page, however many things are drawn. */
function watchShownTheme(onChange: () => void): () => void {
  themeWatchers.add(onChange)
  if (!themeObserver) {
    themeObserver = new MutationObserver(() => themeWatchers.forEach(watcher => watcher()))
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  }
  return () => {
    themeWatchers.delete(onChange)
    if (themeWatchers.size > 0) return
    themeObserver?.disconnect()
    themeObserver = null
  }
}
