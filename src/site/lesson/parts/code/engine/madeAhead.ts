// Remembers the last few things that took long to make, also while they are being made, so what was made before it was
// asked for is not made again. They are made one after another.
const MOST = 4

export function madeAhead<From, To>(make: (from: From) => Promise<To>, keeps: (made: To) => boolean): (from: From) => Promise<To> {
  const kept = new Map<string, Promise<To>>()
  let line: Promise<unknown> = Promise.resolve()
  return from => {
    const key = JSON.stringify(from)
    const before = kept.get(key)
    if (before) return before
    const making = line.then(() => make(from))
    line = making.catch(() => undefined)
    kept.set(key, making)
    const forget = () => { if (kept.get(key) === making) kept.delete(key) }
    making.then(made => { if (!keeps(made)) forget() }, forget)
    if (kept.size > MOST) kept.delete(kept.keys().next().value!)
    return making
  }
}
