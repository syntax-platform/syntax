// Tiles put into numbered spaces, each tile once: the actions behind every page that is answered that way.
import type { ActionCall, ActionOffer, Outcome } from './contract.js'

/** The tile in each space, by its id, or null for a space that is still open. */
export type Spaces = (string | null)[]
/** `only` is the one space (from 0) this tile may go to, where each space has tiles of its own. */
interface Tile { id: string; says: string; only?: number }

export const eachOnce = (tiles: readonly Tile[], spaces: Spaces, count: number): boolean => {
  const placed = spaces.filter(id => id !== null)
  return spaces.length === count && new Set(placed).size === placed.length && spaces.every((id, at) => id === null || tiles.some(tile => tile.id === id && (tile.only ?? at) === at))
}

/** `space` is what the page calls one: "gap", "place". With `again`, a tile may lie in more than one. */
export function actOnSpaces(tiles: readonly Tile[], spaces: Spaces, call: ActionCall, space: string, again = false): Outcome<Spaces> {
  const next = [...spaces]
  const indexOf = (value: unknown) => {
    const at = Number(value) - 1
    return Number.isInteger(at) && at >= 0 && at < next.length ? at : -1
  }
  if (call.action === 'clear') return { ok: true, value: next.fill(null) }
  if (call.action === 'place') {
    const at = indexOf(call.space)
    const id = String(call.tile)
    if (at < 0) return { ok: false, fix: `"space" is a ${space} from 1 to ${next.length}.` }
    const tile = tiles.find(one => one.id === id)
    if (tile?.only !== undefined && tile.only !== at) return { ok: false, fix: `That tile is for ${space} ${tile.only + 1}. For ${space} ${at + 1} take one of: ${tiles.filter(one => one.only === at).map(one => one.id).join(', ')}.` }
    if (!tile) return { ok: false, fix: `"tile" is one of: ${tiles.map(tile => tile.id).join(', ')}.` }
    if (!again && next.includes(id)) return { ok: false, fix: `That tile is in a ${space} already. Use "move".` }
    next[at] = id
    return { ok: true, value: next }
  }
  if (call.action === 'take-out') {
    const at = indexOf(call.space)
    if (at < 0 || next[at] === null) return { ok: false, fix: `Name a ${space} that holds a tile.` }
    next[at] = null
    return { ok: true, value: next }
  }
  if (call.action === 'move') {
    const [from, to] = [indexOf(call.from), indexOf(call.to)]
    if (tiles.some(tile => tile.only !== undefined)) return { ok: false, fix: `Each ${space} has tiles of its own, so none can move to another. Use "place".` }
    if (from < 0 || to < 0 || next[from] === null) return { ok: false, fix: `Move a tile "from" a ${space} that holds one "to" another ${space}.` }
    ;[next[from], next[to]] = [next[to]!, next[from]!]
    return { ok: true, value: next }
  }
  return { ok: false, fix: 'The actions are place, take-out, move and clear.' }
}

export function offersForSpaces(tiles: readonly Tile[], spaces: Spaces, space: string, again = false): ActionOffer[] {
  const free = tiles.filter(tile => again || !spaces.includes(tile.id))
  const those = (holds: boolean) => spaces.flatMap((id, i) => ((id !== null) === holds ? [String(i + 1)] : []))
  const place: ActionOffer = { action: 'place', purpose: `Put a tile in an open ${space}.`, args: {
    tile: { purpose: `The tile: ${free.map(tile => (tile.id === tile.says ? tile.id : `${tile.id} is "${tile.says}"${tile.only === undefined ? '' : ` for ${space} ${tile.only + 1}`}`)).join(', ')}.`, oneOf: free.map(tile => tile.id) },
    space: { purpose: `The ${space}, counted from 1.`, oneOf: those(false) },
  } }
  const back: ActionOffer[] = [
    { action: 'take-out', purpose: 'Take a tile back out.', args: { space: { purpose: `The ${space} it is in.`, oneOf: those(true) } } },
    { action: 'clear', purpose: `Empty every ${space}.`, args: {} },
  ]
  return [...(spaces.includes(null) ? [place] : []), ...(those(true).length ? back : [])]
}
