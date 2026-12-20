/**
 * The drawings behind the top bar: both deep space, near black: a violet night for Beta, a
 * cold teal one with a draughtsman's lines for Dev. How they are built follows
 * T3 Code's SidebarStageBackdrop.tsx (MIT, THIRD-PARTY-NOTICES.md); the drawings themselves are ours. They are quiet
 * on purpose: the bar's words are read over them. Each is one tile, repeated across any width.
 */
type Star = readonly [x: number, y: number, r: number, opacity: number]
const STARS: readonly Star[] = [
  [9, 22, 0.5, 0.6], [31, 8, 0.7, 0.85], [52, 41, 0.4, 0.5], [77, 17, 0.5, 0.65], [101, 52, 0.4, 0.45],
  [118, 6, 0.5, 0.7], [139, 29, 0.7, 0.8], [163, 13, 0.4, 0.5], [181, 46, 0.5, 0.5], [204, 21, 0.5, 0.7],
  [227, 7, 0.7, 0.85], [243, 36, 0.4, 0.5], [269, 15, 0.5, 0.65], [288, 49, 0.4, 0.45], [307, 25, 0.6, 0.75],
  [329, 9, 0.4, 0.55], [348, 38, 0.5, 0.55],
]
const SPARKLES: readonly (readonly [x: number, y: number])[] = [[64, 27], [192, 33], [316, 14]]

const stars =
  `<g fill="#f1edff">${STARS.map(([x, y, r, o]) => `<circle cx="${x}" cy="${y}" r="${r}" fill-opacity="${o}"/>`).join('')}</g>` +
  `<path stroke="#d6ccff" stroke-width=".7" stroke-linecap="round" stroke-opacity=".8" d="${SPARKLES.map(([x, y]) => `M${x - 2} ${y}h4M${x} ${y - 2}v4`).join('')}"/>`

/** Soft banks of cloud along the bottom of the bar, in three sizes so the tile does not read as a pattern. */
const clouds = (colors: readonly [string, string, string]) =>
  `<defs><linearGradient id="c" x2="1">${colors.map((color, i) => `<stop offset="${i / 2}" stop-color="${color}" stop-opacity=".55"/>`).join('')}</linearGradient><filter id="b" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs><g fill="url(#c)" filter="url(#b)"><path d="M40 96c4-18 22-26 38-22 8-18 40-22 54-4 16-8 36 0 40 14 12 0 20 4 24 12z"/><path d="M330 96c2-12 14-18 26-16 8-14 32-14 40 0 12-2 22 4 24 16z"/><path d="M560 96c4-16 20-24 34-20 10-20 46-24 62-4 20-6 40 4 42 24z"/></g>`

const grid =
  '<path stroke="#fff" stroke-opacity=".045" stroke-width=".5" d="M8 0v32M16 0v32M24 0v32M0 8h32M0 16h32M0 24h32"/><path stroke="#fff" stroke-opacity=".08" stroke-width=".6" d="M0 0v32M0 0h32"/>'

/** A planet, its orbit, a moon and a rocket as a draughtsman would set them out, with measuring lines. Empty from 510 on:
 * the mark stands there on a desk. */
const plans = `<g stroke="#8ff3ff" stroke-width=".8" stroke-linecap="round" stroke-opacity=".42"><circle cx="150" cy="30" r="11"/><ellipse cx="150" cy="30" rx="24" ry="6" transform="rotate(-18 150 30)" stroke-dasharray="3 3"/><path d="M150 12v36M132 30h36" stroke-opacity=".25"/><path d="M196 48h92M196 45v6M288 45v6" stroke-dasharray="5 4"/><circle cx="356" cy="22" r="5"/><path d="M330 22a26 26 0 0 0 52 0" stroke-dasharray="2.5 3.5"/><path d="M470 30h24l12 5-12 5h-24zM470 30l-7-5M470 40l-7 5M484 30v10"/><path d="M463 52h43M463 49.5v5M506 49.5v5" stroke-opacity=".35"/></g>`

/** A drawing as a CSS picture. */
function picture(width: number, height: number, inner: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">${inner}</svg>`
  return `url("data:image/svg+xml,${svg.replaceAll('"', "'").replace(/[#<>%]/g, encodeURIComponent)}")`
}

/** What sky.css paints with on every bar of a channel: the nearest drawing first. */
export const SKY_PICTURES = {
  beta: `${picture(360, 60, stars)} 50% 0, ${picture(760, 100, clouds(['#5d8df0', '#8a6bf0', '#e07ad0']))} 50% calc(100% + 16px) repeat-x`,
  dev: `${picture(360, 60, stars)} 30% 0, ${picture(760, 100, clouds(['#1fd1b9', '#2a8cf0', '#38e0f0']))} 20% calc(100% + 16px) repeat-x, ${picture(32, 32, grid)} 50% 0`,
}

/** Dev's plans, shown only where no words stand on them. */
export const PLANS = `${picture(760, 64, plans)} 50% 0 repeat-x`
