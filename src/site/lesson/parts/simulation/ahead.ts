// Brings the simulations of a lesson to this device before their pages are reached. Each is a megabyte or more to send.
import { simulationAt, simulationsOfKind, type PageDoc, type SimulationInput } from '@syntax-platform/course'
import { readSoundPreference } from '../../../settings/settingsModel'

/** What the lesson sets stands after the #, so one file serves every page that opens the same screen. */
export function addressOf(input: SimulationInput, atGoal = false): string {
  const { name, set, hide, goal } = input, { version, whole, screen: { n } } = simulationAt(input)!
  const asked = new URLSearchParams({ screens: String(n), homeScreen: 'false', allowLinks: 'false', yotta: 'false', audio: readSoundPreference() ? 'enabled' : 'muted' })
  return `${import.meta.env.BASE_URL}simulations/${name}-${version}.html?${asked}&postMessageOnLoad#${encodeURIComponent(JSON.stringify({ ...(whole ? { whole } : {}), set, hide, goal, ...(atGoal ? { shown: true } : {}) }))}`
}

const fetched = new Set<string>()
const withoutSetting = (address: string) => address.slice(0, address.indexOf('#'))
const savesData = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** One after another, each in a frame that may run nothing: a browser keeps what a frame loaded only for another frame,
 *  so `fetch` would load it twice. Returns the way to call off the rest. */
export function fetchSimulations(pages: readonly PageDoc[]): () => void {
  const left = savesData() ? [] : [...new Set(pages.filter(page => simulationsOfKind(page.kind)).map(page => withoutSetting(addressOf(page.input as SimulationInput))))]
  let frame: HTMLIFrameElement | undefined
  const next = () => {
    frame?.remove()
    const address = left.find(each => !fetched.has(each))
    if (!address) return
    frame = document.createElement('iframe')
    frame.hidden = true
    frame.setAttribute('sandbox', '')
    frame.onload = () => { fetched.add(address); next() }
    frame.src = address
    document.body.append(frame)
  }
  next()
  return () => { left.length = 0; frame?.remove() }
}
