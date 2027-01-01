// Runs inside the frame, at the end of PhET's own file, and sets the simulation the way the lesson asks. It is told by the
// address, after the #, `{"set":{…},"hide":[…]}`, and does only what the simulation's own file names, so an address from
// anybody else can do no more than a hand on the screen. scripts/simulations.mjs puts it there.
import type { Inside, Screen, Simulation } from './define.js'

declare const phet: any
type Program = Inside['model']

const plain = (words: unknown): string => String(words ?? '').replace(/[\u202a-\u202e]/g, '').replace(/<[^>]*>/g, '').trim()
const nameOf = (value: Program): string => plain(value?.tandemName ?? value?.name?.value ?? value?.name ?? value)

function insideOf(model: Program, view: Program): Inside {
  const parts: Inside['parts'] = test => {
    const found: Program[] = []
    const look = (part: Program) => { if (test(part)) found.push(part); part.children?.forEach(look) }
    look(view)
    return found
  }
  const wordsIn = (part: Program): string => {
    const words: string[] = []
    const look = (one: Program) => { const said = one.string ?? one.text; if (typeof said === 'string') words.push(plain(said)); else one.children?.forEach(look) }
    look(part)
    return words.join(' ')
  }
  return {
    model, view, parts, names: phet,
    panel: (...words) => parts(part => part !== view && words.every(word => wordsIn(part).includes(word))).sort((a, b) => wordsIn(a).length - wordsIn(b).length || b.width * b.height - a.width * a.height)[0],
    tick: (label, on) => {
      const boxes = parts(part => 'disposeCheckbox' in part && wordsIn(part) === label)
      if (!boxes.length) throw new Error(`No box says "${label}".`)
      for (const box of boxes) {
        if (box.checkedNode.visible !== on) box.inputListeners.find((listener: Program) => listener.fire).fire(null)
      }
    },
    choose: (property, name) => {
      const value = property.validValues?.find((one: Program) => nameOf(one) === name)
      if (value === undefined) throw new Error(`There is no "${name}". There is: ${property.validValues?.map(nameOf).join(', ')}.`)
      property.value = value
    },
  }
}

interface Asked { set?: Record<string, unknown>; hide?: string[] }

function arrange({ set = {}, hide = [] }: Asked, screen: Screen, inside: Inside) {
  const each = (name: string, act: () => void) => {
    try { act() } catch (error) { console.error(`Syntax could not set "${name}".`, error) }
  }
  for (const [name, setting] of Object.entries(screen.set ?? {})) if (name in set) each(name, () => setting.put(inside, set[name] as never))
  for (const name of hide) each(name, () => { for (const part of [screen.hide![name]!.find(inside)].flat()) part.visible = false })
}

/** When it is whole, which is before it is first shown, and again each time its own Reset All is pressed. */
export function arrangeWhenReady(simulation: Simulation) {
  const asked = new URLSearchParams(location.search)
  const screen = Object.values(simulation.screens).find(({ n }) => String(n) === asked.get('screens'))
  const wanted = JSON.parse(decodeURIComponent(location.hash.slice(1)) || 'null') as Asked | null
  if (!screen || !wanted) return
  const look = setInterval(() => {
    const sim = phet?.joist?.sim
    // The older ones do not say when they are whole. They are once the last screen is drawn.
    const at = sim?.screens?.at(-1)
    if (!at?._view || sim.isConstructionCompleteProperty?.value === false) return
    clearInterval(look)
    const inside = insideOf(at._model, at._view)
    arrange(wanted, screen, inside)
    for (const button of inside.parts(part => 'disposeResetAllButton' in part || 'disposeResetAllButton' in (part.parent ?? {}))) button.addListener?.(() => setTimeout(() => arrange(wanted, screen, inside)))
  }, 10)
  setTimeout(() => clearInterval(look), 60_000)
}
