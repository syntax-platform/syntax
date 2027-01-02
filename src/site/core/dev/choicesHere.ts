// What was chosen for this checkout, as this browser has it. The dev server keeps the choices (scripts/dev-setup.mjs) and
// tells every page of a change: the Dev page takes it on where it stands, and every other page opens again with it.
import { useSyncExternalStore } from 'react'
import { loadSitePrefs, readSoundPreference, saveSitePrefs, writeSoundPreference, type SitePrefs } from '../../settings/settingsModel'
import { hasPart } from '../channel'
import { inWords, isLab, isPart, startOf, type ChoiceId, type Chosen, type SettingId, type Value } from '../choices'
import { isLabEnabled, setLabEnabled } from '../labs'
import { readJson, writeText } from '../storage/device'
import { markCloudSyncDirty } from '../sync/syncState'
import { readColorModePreference, writeColorModePreference, type ColorModePreference } from '../theme/colorMode'
import { inDevHome } from './devHome'
import { TAKEN_CHOICES_KEY } from './devHomeKeys'
import { devSetup, type DevSetup } from './devSetup'

const SETUP_PATH = '/__syntax-dev/setup'

interface Here {
  read: () => Value
  save: (to: Value) => boolean
}
const inPrefs = (id: 'questionSide' | 'drawMode' | 'working' | 'showPlan' | 'showHints' | 'robot' | 'pace' | 'logoClickTarget'): Here => ({
  read: () => loadSitePrefs()[id],
  save: to => saveSitePrefs({ ...loadSitePrefs(), [id]: to } as SitePrefs),
})

/** Each setting, read and saved the way its own screen does. */
const SETTING: Record<SettingId, Here> = {
  theme: { read: readColorModePreference, save: to => writeColorModePreference(to as ColorModePreference) },
  sounds: { read: readSoundPreference, save: to => writeSoundPreference(to === true) },
  questionSide: inPrefs('questionSide'),
  drawMode: inPrefs('drawMode'),
  working: inPrefs('working'),
  showPlan: inPrefs('showPlan'),
  showHints: inPrefs('showHints'),
  robot: inPrefs('robot'),
  pace: inPrefs('pace'),
  logoClickTarget: inPrefs('logoClickTarget'),
}

/** How something is in this browser now, whoever changed it. A real account's own settings are neither read nor changed. */
export const valueHere = (id: ChoiceId): Value => (!inDevHome() ? devSetup()?.chosen[id] ?? startOf(id) : isPart(id) ? hasPart(id) : isLab(id) ? isLabEnabled(id) : SETTING[id].read())

/** False when the browser would not keep one of them. */
function save(ids: readonly ChoiceId[], chosen: Chosen): boolean {
  if (!inDevHome()) return true
  const kept = ids.map(id => {
    const to = chosen[id] ?? startOf(id)
    if (isPart(id) || valueHere(id) === to) return true
    return isLab(id) ? setLabEnabled(id, to === true) : SETTING[id].save(to)
  })
  markCloudSyncDirty()
  return writeText(TAKEN_CHOICES_KEY, JSON.stringify(chosen)) && kept.every(Boolean)
}

/**
 * Takes on each choice that changed since this browser last did, so what a person then changes on the page stays theirs.
 * Says whether anything here is different now.
 */
export function takeChoices(chosen: Chosen): boolean {
  const taken = (readJson(TAKEN_CHOICES_KEY) ?? {}) as Chosen
  const changed = ([...new Set([...Object.keys(taken), ...Object.keys(chosen)])] as ChoiceId[]).filter(id => taken[id] !== chosen[id])
  const before = changed.map(valueHere)
  return changed.length > 0 && save(changed, chosen) && changed.some((id, i) => valueHere(id) !== before[i])
}

const listeners = new Set<() => void>()
let changes = 0

/** The Dev page has taken on a change that what is loaded of Syntax has not. */
export const changedHere = (): boolean => changes > 0
export function tellChanged(): void {
  changes += 1
  for (const listener of listeners) listener()
}
/** Draws again when the setup of this Dev changes. */
export const useSetupChanges = (): number =>
  useSyncExternalStore(listener => (listeners.add(listener), () => void listeners.delete(listener)), () => changes, () => 0)

async function ask(method: string, body: object | null, chosen: Chosen, ids: readonly ChoiceId[]): Promise<void> {
  const answer = await fetch(SETUP_PATH, { method, ...(body ? { body: JSON.stringify(body) } : {}) })
  if (!answer.ok) throw new Error(`Dev answered ${answer.status}`)
  const setup = devSetup()
  if (setup) setup.chosen = chosen
  const kept = save(ids, chosen)
  tellChanged()
  if (!kept) throw new Error('The browser did not keep it')
}

/** Chooses one thing for this checkout, and has it here at once. */
export function chooseHere(id: ChoiceId, to: Value): Promise<void> {
  const chosen = { ...devSetup()?.chosen }
  delete chosen[id]
  if (to !== startOf(id)) chosen[id] = to
  return ask('POST', { id, to: inWords(to) }, chosen, [id])
}

/** Everything as it starts, here and for the checkout. */
export const putAllBack = (ids: readonly ChoiceId[]): Promise<void> => ask('DELETE', null, {}, ids)

/** Hears of a change made by a command or another page. */
export function onSetupTold(hear: (setup: DevSetup) => void): void {
  import.meta.hot?.on('syntax-dev:setup', hear)
}
