import { useCallback, useEffect, useState } from 'react'
import { logWarn } from '../log'

export type ColorModePreference = 'system' | 'light' | 'dark'
export type ResolvedColorMode = 'light' | 'dark'

const SITE_COLOR_MODE_KEY = 'syntax.color-mode.v1'
const LEGACY_THEME_KEY = 'mpm2d-brilliant-theme-v1'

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
    const legacy = localStorage.getItem(LEGACY_THEME_KEY)
    if (legacy === 'light' || legacy === 'dark') {
      return legacy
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

export function applyColorMode(pref: ColorModePreference): ResolvedColorMode {
  const resolved = resolveColorMode(pref)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved
    document.documentElement.dataset.colorMode = pref
    document.documentElement.style.colorScheme = resolved
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', resolved === 'dark' ? '#111215' : '#ffffff')
    }
  }
  return resolved
}

export function writeColorModePreference(next: ColorModePreference): boolean {
  applyColorMode(next)
  try {
    localStorage.setItem(SITE_COLOR_MODE_KEY, next)
    if (next === 'system') {
      localStorage.removeItem(LEGACY_THEME_KEY)
    } else {
      localStorage.setItem(LEGACY_THEME_KEY, next)
    }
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
