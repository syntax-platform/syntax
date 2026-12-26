// Each course's pattern: a drawing worked out from its subject, laid faintly on its colour behind
// its object, never under words. White lines on a 240 square, returned as a CSS image. A course
// without its own pattern has a plain ground.

type Point = readonly [number, number]
const r = (n: number) => Math.round(n * 10) / 10
const line = (p: readonly Point[]) => 'M' + p.map(([x, y]) => `${r(x)} ${r(y)}`).join('L')

const PATTERNS: Record<string, () => string> = {
  // Coils seen from the side: the curve a point on a rolling spring draws.
  'sample-springs-and-pendulums': () =>
    Array.from({ length: 7 }, (_, row) => {
      const p: Point[] = []
      for (let t = -2; t < 60; t += 0.22) p.push([t * 5.2 + Math.sin(t) * 13 + (row % 2) * 16, 18 + row * 36 - Math.cos(t) * 13])
      return `<path d="${line(p)}"/>`
    }).join(''),
  // Two sounds meeting: rings spreading from two places.
  'sample-patterns-in-sound': () =>
    [[50, 190], [200, 60]]
      .map(([x, y]) => Array.from({ length: 15 }, (_, i) => `<circle cx="${x}" cy="${y}" r="${12 + i * 15}"/>`).join(''))
      .join(''),
  // Wires on a board: straight runs, square turns and a pad where each one stops.
  'sample-boolean-circuits': () => {
    let seed = 11
    const next = (n: number) => (seed = (seed * 16807) % 2147483647) % n
    return Array.from({ length: 44 }, () => {
      let x = next(13) * 20
      let y = next(13) * 20
      const p: Point[] = [[x, y]]
      for (let i = 0; i < 4; i++) {
        if (i % 2) y += (next(5) - 2) * 20
        else x += (next(5) - 2) * 20
        p.push([x, y])
      }
      return `<path d="${line(p)}"/><circle class="dot" cx="${p[0][0]}" cy="${p[0][1]}" r="3.2"/><circle class="dot" cx="${x}" cy="${y}" r="3.2"/>`
    }).join('')
  },
  // One set of figures drawn at a dozen different scales.
  'sample-charts-that-tell-truth': () => {
    const v = [0, 4, 2, 9, 6, 13, 10, 18, 12, 21, 17, 26, 22]
    return Array.from({ length: 13 }, (_, row) =>
      `<path d="${line(v.map((h, i) => [i * 20, 24 + row * 19 - h * (0.25 + row * 0.11)] as const))}"/>`).join('')
  },
  // Pascal's triangle, odd numbers large and even numbers small.
  'sample-counting-arrangements': () => {
    let row = [1]
    let out = ''
    for (let n = 0; n < 17; n++) {
      row.forEach((v, i) => { out += `<circle class="dot" cx="${r(120 + (i - n / 2) * 15)}" cy="${r(6 + n * 14)}" r="${v ? 5 : 1.6}"/>` })
      row = [1, ...row.slice(1).map((v, i) => (v + row[i]!) % 2), 1]
    }
    return out
  },
  // Sixty minutes round a clock, each joined to its double.
  'sample-modular-clocks': () => {
    const at = (k: number): Point => [120 + 116 * Math.cos((k * Math.PI) / 30 - Math.PI / 2), 120 + 116 * Math.sin((k * Math.PI) / 30 - Math.PI / 2)]
    return Array.from({ length: 60 }, (_, i) => `<path d="${line([at(i), at((i * 2) % 60)])}"/>`).join('') + '<circle cx="120" cy="120" r="116"/>'
  },
  // Orbits that share one sun, as Kepler drew them.
  'sample-orbits-and-gravity': () =>
    Array.from({ length: 11 }, (_, i) => {
      const a = 16 + i * 15
      const e = 0.55
      const b = a * Math.sqrt(1 - e * e)
      const t = i * 2.1
      return `<g transform="rotate(-28 92 140)"><ellipse cx="${r(92 + a * e)}" cy="140" rx="${a}" ry="${r(b)}"/><circle class="dot" cx="${r(92 + a * e + a * Math.cos(t))}" cy="${r(140 + b * Math.sin(t))}" r="3.6"/></g>`
    }).join(''),
  // A bubble sort, left to right: every line is one card finding its place.
  'sample-sorting-and-order': () => {
    const a = [9, 3, 12, 6, 1, 10, 4, 13, 7, 2, 11, 5, 8, 0]
    const trail: Point[][] = []
    a.forEach((v, i) => { trail[v] = [[-4, i]] })
    let x = 0
    for (let pass = 0; pass < 13; pass++) {
      for (let i = pass % 2; i < 13; i += 2) if (a[i]! > a[i + 1]!) [a[i], a[i + 1]] = [a[i + 1]!, a[i]!]
      x += 19
      a.forEach((v, i) => trail[v]!.push([x, i]))
    }
    const y = (i: number) => r(8 + i * 17.2)
    return trail.map(p => `<path d="M${p.map(([px, i], k) => k === 0 ? `${px} ${y(i)}` : `C${px - 9} ${y(p[k - 1]![1])} ${px - 10} ${y(i)} ${px} ${y(i)}`).join('')}"/>`).join('')
  },
}

const cache = new Map<string, string>()
const read = new Map<string, HTMLImageElement>()

/** The course's pattern as a CSS `url(...)`, or null when it has none. */
export function coursePatternUrl(courseId: string): string | null {
  const draw = PATTERNS[courseId]
  if (!draw) return null
  let url = cache.get(courseId)
  if (!url) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" preserveAspectRatio="xMidYMid slice"><style>path,circle,ellipse{fill:none;stroke:#fff;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}.dot{fill:#fff;stroke:none}</style>${draw()}</svg>`
    url = `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}")`
    cache.set(courseId, url)
  }
  return url
}

/** Has the browser read a pattern before it is shown. It is a drawing of up to 150 parts, and the press that shows it would wait. */
export function readPatternAhead(courseId: string): void {
  const url = coursePatternUrl(courseId)
  if (!url || read.has(courseId)) return
  const image = new Image()
  image.src = url.slice('url("'.length, -'")'.length)
  read.set(courseId, image)
}
