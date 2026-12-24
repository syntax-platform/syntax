import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CLOUD_SYNC_APPLIED_EVENT, markCloudSyncDirty } from './sync/syncState'
import { readColorModePreference, useColorMode } from './theme/colorMode'
import { SEMA_ON } from '../semaSwitch'
import {
  DEFAULT_COLOR_MODE,
  DEFAULT_SITE_PREFS,
  DEFAULT_SOUND_ON,
  loadSitePrefs,
  readSoundPreference,
  saveSitePrefs,
  writeSoundPreference,
  type SitePrefs,
} from '../settings/settingsModel'
import { markHasHadCourse, readHasEverHadCourse } from '../welcome/hadCourse'
import { writeIntroOnOpen } from '../welcome/welcomeIntro'

/**
 * Manages persisted user preferences (color mode, sound, site prefs, and first-course flag),
 * marks cloud sync dirty on writes, and reloads when cloud sync applies remote changes.
 */
export function useSitePreferences(installedCourseCount: number) {
  const { preference: colorMode, resolved: resolvedTheme, setPreference: setColorModeRaw } =
    useColorMode()

  const setColorMode = useCallback(
    (next: Parameters<typeof setColorModeRaw>[0]) => {
      const saved = setColorModeRaw(next)
      markCloudSyncDirty()
      return saved
    },
    [setColorModeRaw],
  )

  const [prefs, setPrefs] = useState<SitePrefs>(loadSitePrefs)
  // Sema shows only when its switch is on and the person has not turned it off (semaSwitch.tsx).
  const showSema = SEMA_ON && prefs.showSema
  const prefsRef = useRef<SitePrefs>(prefs)
  prefsRef.current = prefs

  const [soundOn, setSoundOn] = useState<boolean>(readSoundPreference)
  const [hasEverHadCourse, setHasEverHadCourse] = useState<boolean>(readHasEverHadCourse)

  useEffect(() => {
    const onCloudApplied = () => {
      setPrefs(loadSitePrefs())
      setSoundOn(readSoundPreference())
      setColorModeRaw(readColorModePreference())
      setHasEverHadCourse(readHasEverHadCourse())
    }
    window.addEventListener(CLOUD_SYNC_APPLIED_EVENT, onCloudApplied)
    return () => window.removeEventListener(CLOUD_SYNC_APPLIED_EVENT, onCloudApplied)
  }, [setColorModeRaw])

  useEffect(() => {
    if (installedCourseCount > 0 && !hasEverHadCourse) {
      markHasHadCourse()
      setHasEverHadCourse(true)
    }
  }, [installedCourseCount, hasEverHadCourse])

  const updateSound = useCallback((next: boolean) => {
    const saved = writeSoundPreference(next)
    setSoundOn(next)
    markCloudSyncDirty()
    return saved
  }, [])

  const patchPrefs = useCallback((patch: Partial<SitePrefs>) => {
    const merged = { ...prefsRef.current, ...patch }
    prefsRef.current = merged
    setPrefs(merged)
    const saved = saveSitePrefs(merged)
    markCloudSyncDirty()
    return saved
  }, [])

  const resetAllSettings = useCallback(() => {
    const colorSaved = setColorMode(DEFAULT_COLOR_MODE)
    const soundSaved = updateSound(DEFAULT_SOUND_ON)
    const prefsSaved = patchPrefs({ ...DEFAULT_SITE_PREFS })
    const introSaved = writeIntroOnOpen(false)
    return colorSaved && soundSaved && prefsSaved && introSaved
  }, [setColorMode, updateSound, patchPrefs])

  return useMemo(
    () => ({ colorMode, resolvedTheme, setColorMode, prefs, showSema, patchPrefs, soundOn, updateSound, hasEverHadCourse, resetAllSettings }),
    [colorMode, resolvedTheme, setColorMode, prefs, showSema, patchPrefs, soundOn, updateSound, hasEverHadCourse, resetAllSettings],
  )
}
