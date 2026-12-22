// Whether this person makes courses, as Create last heard it. Null: never asked on this device.
const KEY = 'syntax.create.makes.v1'

export function keptMakes(): boolean | null {
  try {
    const kept = localStorage.getItem(KEY)
    return kept === null ? null : kept === '1'
  } catch {
    return null
  }
}

export function keepMakes(makes: boolean): void {
  try {
    localStorage.setItem(KEY, makes ? '1' : '0')
  } catch {
    // Not kept: the next visit asks before it knows.
  }
}
