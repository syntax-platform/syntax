/**
 * The drawings behind the top bar on Dev and Beta, one look for each channel in each scheme: soft clouds, and on them
 * pixel art in 2 pixel squares only for the small things, as on Syntax's lesson pictures. Beta is a starry sky with a
 * constellation; Dev is a blueprint crossed by circuit traces and measuring lines. How they are layered follows T3
 * Code's SidebarStageBackdrop.tsx (MIT, THIRD-PARTY-NOTICES.md); the drawings and colours are ours. Each is one tile
 * 768 wide, repeated, and quiet wherever the bar's words stand on it.
 */
const P = 2 // one pixel of the art, in CSS pixels
const W = 768
const H = 64

/** Squares of the art as a path: each [x, y] is one pixel, in pixels of the art. */
function cells(list: readonly (readonly [number, number])[]): string {
  return list.map(([x, y]) => `M${x * P} ${y * P}h${P}v${P}h-${P}z`).join('')
}

// ---- Clouds -------------------------------------------------------------------------------------------------------

/** A puff of cloud: [x, y, radius] in CSS pixels on the tile. */
type Puff = readonly [x: number, y: number, r: number]

/** Two depths. The far clouds are tall and faint; the near ones are low and bright. Both rise only in the middle of the
 *  tile, where no word is, and lie along the foot elsewhere. */
const FAR: readonly Puff[] = [
  [236, 62, 18], [262, 50, 24], [294, 42, 26], [326, 50, 22], [350, 60, 18],
  [470, 60, 18], [498, 48, 22], [526, 54, 19], [548, 64, 14],
  [40, 70, 16], [66, 66, 16], [676, 70, 18], [704, 67, 15],
]
const NEAR: readonly Puff[] = [
  [276, 70, 15], [300, 62, 18], [328, 59, 19], [356, 64, 17], [380, 71, 13],
  [498, 72, 13], [520, 67, 15], [544, 71, 12],
  [128, 75, 14], [150, 72, 14], [172, 76, 12], [622, 75, 13], [642, 73, 13],
]

/** Soft clouds, coloured from left to right. No cloud reaches the tile's edge, so it repeats without a seam. */
function clouds(colors: readonly string[], far: number, near: number): string {
  const puffs = (list: readonly Puff[]) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')
  const blur = (id: string, by: number) => `<filter id="${id}" x="0" y="-40" width="${W}" height="${H + 80}" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="${by}"/></filter>`
  return (
    `<defs><linearGradient id="c" x2="${W}" gradientUnits="userSpaceOnUse">${colors.map((color, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join('')}</linearGradient>${blur('f', 7)}${blur('n', 3.5)}</defs>` +
    `<g fill="url(#c)"><g filter="url(#f)" opacity="${far}">${puffs(FAR)}</g><g filter="url(#n)" opacity="${near}">${puffs(NEAR)}</g></g>`
  )
}

// ---- Beta: stars and a constellation ----------------------------------------------------------------------------------

/** Stars as [x, y, kind] in pixels of the art: a dot, a cross of five, or a bright one with longer arms. */
type Star = readonly [x: number, y: number, kind: 'dot' | 'cross' | 'bright']
const STARS: readonly Star[] = [
  [12, 4, 'dot'], [40, 7, 'dot'], [70, 3, 'dot'], [88, 13, 'dot'], [118, 3, 'dot'], [146, 22, 'dot'], [172, 5, 'dot'],
  [188, 3, 'dot'], [262, 6, 'dot'], [281, 13, 'dot'], [306, 4, 'dot'], [336, 5, 'dot'], [364, 3, 'dot'], [103, 9, 'cross'],
  // The constellation, in the bar's empty middle (sky.css centres the tile).
  [196, 17, 'dot'], [205, 8, 'cross'], [218, 5, 'dot'], [230, 9, 'bright'], [237, 17, 'dot'], [251, 14, 'cross'],
]
/** The constellation, as the stars each line joins (indexes into STARS). */
const LINKS: readonly (readonly [number, number])[] = [[14, 15], [15, 16], [16, 17], [17, 18], [18, 19]]

function starCells(kind: Star[2]): [number, number][] {
  if (kind === 'dot') return [[0, 0]]
  if (kind === 'cross') return [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]
  return [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]]
}

/** A constellation's line, dotted in pixels: one every two. */
function dottedLine([ax, ay]: Star, [bx, by]: Star): [number, number][] {
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay))
  const dots: [number, number][] = []
  for (let i = 2; i < steps - 1; i += 2) dots.push([Math.round(ax + ((bx - ax) * i) / steps), Math.round(ay + ((by - ay) * i) / steps)])
  return dots
}

function sky(star: string, starStrength: number, line: string, lineStrength: number): string {
  const stars = STARS.flatMap(([x, y, kind]) => starCells(kind).map(([dx, dy]) => [x + dx, y + dy] as [number, number]))
  const bright = STARS.filter(([, , kind]) => kind !== 'dot').map(([x, y]) => [x, y] as [number, number])
  const dots = LINKS.flatMap(([a, b]) => dottedLine(STARS[a], STARS[b]))
  return (
    `<path shape-rendering="crispEdges" fill="${line}" fill-opacity="${lineStrength}" d="${cells(dots)}"/>` +
    `<path shape-rendering="crispEdges" fill="${star}" fill-opacity="${starStrength}" d="${cells(stars)}"/>` +
    `<path fill="#fff" fill-opacity="${Math.min(1, starStrength + 0.15)}" d="${cells(bright)}"/>`
  )
}

// ---- Dev: the blueprint -------------------------------------------------------------------------------------------

/** Squared paper: a fine square every 8, a firmer one every 32. Lines, not pixels, so they stay hairlines. */
const paper = (color: string, minor: number, major: number) =>
  `<pattern id="m" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" stroke="${color}" stroke-opacity="${minor}" stroke-width=".5"/></pattern>` +
  `<pattern id="j" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" stroke="${color}" stroke-opacity="${major}" stroke-width=".6"/></pattern>` +
  `<rect width="${W}" height="${H}" fill="url(#m)"/><rect width="${W}" height="${H}" fill="url(#j)"/>`

/** Circuit traces, as on the lesson pictures: a hairline that turns square, with a pixel pad at each end. */
const TRACES: readonly (readonly (readonly [number, number])[])[] = [
  [[112, 8], [130, 8], [130, 14], [146, 14]],
  [[204, 5], [226, 5], [226, 15], [244, 15]],
]

const traces = (color: string, strength: number) =>
  `<path stroke="${color}" stroke-opacity="${strength}" stroke-width=".7" d="${TRACES.map(trace => `M${trace.map(([x, y]) => `${x * P + 1} ${y * P + 1}`).join('L')}`).join('')}"/>` +
  `<path shape-rendering="crispEdges" fill="${color}" fill-opacity="${Math.min(1, strength * 1.5)}" d="${cells(TRACES.flatMap(trace => [trace[0], trace.at(-1)!]))}"/>`

/** Measuring lines, crosshairs and dashed circles, as a draughtsman leaves them, spread over the whole tile. */
const marks = (color: string, strength: number) =>
  `<g stroke="${color}" stroke-opacity="${strength}" stroke-width=".6" stroke-linecap="round">` +
  `<path d="M300 44h84M300 41v6M384 41v6" stroke-dasharray="5 4"/><path d="M520 10v28M517 10h6M517 38h6" stroke-dasharray="4 4"/>` +
  `<circle cx="352" cy="22" r="12" stroke-dasharray="3.5 4"/><path d="M352 17v10M347 22h10" stroke-width=".45"/>` +
  `<path d="M196 10h6M199 7v6M556 12l5 5M561 12l-5 5M724 10l5 5M729 10l-5 5"/></g>`

/** The ruler along the top edge: a tick every 8, a longer one every 40. */
const ruler = (color: string, strength: number) =>
  `<pattern id="r" width="40" height="6" patternUnits="userSpaceOnUse"><path d="M.5 0v5M8.5 0v2.5M16.5 0v2.5M24.5 0v2.5M32.5 0v2.5" stroke="${color}" stroke-opacity="${strength}" stroke-width=".6"/></pattern><rect width="${W}" height="6" fill="url(#r)"/>`

const blueprint = (line: string, look: { paper: [number, number]; traces: number; marks: number; ruler: number }): string =>
  paper(line, ...look.paper) + ruler(line, look.ruler) + marks(line, look.marks) + traces(line, look.traces)

// ---- The looks ----------------------------------------------------------------------------------------------------

/** A drawing as a CSS picture. Its pixels are drawn square (crispEdges), its lines smooth. */
function picture(inner: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none">${inner}</svg>`
  return `url("data:image/svg+xml,${svg.replaceAll('"', "'").replace(/[#<>%]/g, encodeURIComponent)}")`
}

export type Channel = 'beta' | 'alpha' | 'dev'
export type Scheme = 'light' | 'dark'

/** Each look: what is drawn on its sky; its clouds, their strength far and near, and the colours they breathe into. */
const LOOKS: Record<Channel, Record<Scheme, { art: string; clouds: readonly string[]; far: number; near: number; breath: readonly string[] }>> = {
  beta: {
    dark: { art: sky('#e9e2ff', 0.75, '#cbbcff', 0.45), clouds: ['#6f7cff', '#a56bf5', '#e07ad0'], far: 0.34, near: 0.6, breath: ['#9a6bff', '#e07ad0', '#ff8fae'] },
    light: { art: sky('#ffffff', 0.75, '#ffffff', 0.5), clouds: ['#f4efff', '#ffffff', '#ffeaf7'], far: 0.4, near: 0.95, breath: ['#ffe6f5', '#ffd6ee', '#ffeedd'] },
  },
  // Beta's sky before sunrise: an ember, so nobody takes it for the Syntax their friends use.
  alpha: {
    dark: { art: sky('#ffe9d6', 0.75, '#ffb58a', 0.5), clouds: ['#ff7a45', '#f0503c', '#ffb13b'], far: 0.32, near: 0.55, breath: ['#ff9a3d', '#ff6a4d', '#ffd05a'] },
    light: { art: sky('#ffffff', 0.8, '#ffffff', 0.55), clouds: ['#fff1e4', '#ffffff', '#fff6d8'], far: 0.42, near: 0.95, breath: ['#ffe3c8', '#ffd9d0', '#fff0c2'] },
  },
  dev: {
    dark: { art: blueprint('#9df4ff', { paper: [0.06, 0.12], traces: 0.45, marks: 0.45, ruler: 0.4 }), clouds: ['#1fd1b9', '#35a6ff', '#38e0f0'], far: 0.28, near: 0.5, breath: ['#35a6ff', '#5a8bff', '#2ee6c8'] },
    light: { art: blueprint('#ffffff', { paper: [0.13, 0.24], traces: 0.65, marks: 0.65, ruler: 0.6 }), clouds: ['#eafcff', '#ffffff', '#ecfffb'], far: 0.4, near: 0.95, breath: ['#dcfff4', '#d8f3ff', '#e8ecff'] },
  },
}

/** The pictures of one look, which sky.css places: its clouds, what is drawn on its sky, and the breath's clouds. */
export function skyPictures(channel: Channel, scheme: Scheme): { clouds: string; art: string; breath: string } {
  const look = LOOKS[channel][scheme]
  return {
    clouds: picture(clouds(look.clouds, look.far, look.near)),
    art: picture(look.art),
    breath: picture(clouds(look.breath, look.far, look.near)),
  }
}
