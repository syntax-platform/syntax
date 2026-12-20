import { readFileSync } from 'node:fs'
import { skyPictures, type Channel, type Scheme } from './skyArt'

/**
 * The channel, worked out in the page before anything loads, by the rule in core/channel.ts; a test holds the two
 * together. Text for a script: the sky and Dev's own home (core/dev/devHomeScript.ts) both ask it.
 */
export const channelRule = (setting: string): string => `(function () {
  var host = location.hostname.toLowerCase()
  var path = location.pathname.toLowerCase()
  var channel = ${JSON.stringify(setting)}
  if (/^(stable|beta|dev|local)$/.test(channel)) return channel
  return /^(localhost|127\\.0\\.0\\.1|::1|\\[::1\\])$|\\.local$|^10(\\.\\d{1,3}){3}$|^172\\.(1[6-9]|2\\d|3[01])(\\.\\d{1,3}){2}$|^192\\.168(\\.\\d{1,3}){2}$|^100\\.(6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])(\\.\\d{1,3}){2}$/.test(host) ? 'local'
    : /^dev\\.|-dev\\./.test(host) ? 'dev'
    : /^beta\\.|-beta\\./.test(host) ? 'beta'
    : /^\\/(syntax-)?dev(\\/|$)/.test(path) ? 'dev'
    : /^\\/(syntax-)?beta(\\/|$)/.test(path) ? 'beta'
    : 'stable'
})()`

/**
 * Names the channel on the page (<html data-channel>) before anything is drawn. On the public site it names nothing, and
 * the bar is as it always is. On Dev and Beta it also gives an iPhone's status bar the sky's colour (--sky-status, which
 * colorMode.ts keeps up when the scheme changes) and rests the sky's breath while the page is hidden.
 */
export function channelScript(setting: string): string {
  return `;(function () {
  var channel = ${channelRule(setting)}
  if (channel === 'stable') return
  if (channel === 'local') channel = 'dev'
  var root = document.documentElement
  root.dataset.channel = channel
  var color = document.querySelector('meta[name="theme-color"]')
  var status = getComputedStyle(root).getPropertyValue('--sky-status').trim()
  if (color && status) color.setAttribute('content', status)
  var rest = function () {
    if (document.hidden) root.dataset.skyRest = ''
    else delete root.dataset.skyRest
  }
  document.addEventListener('visibilitychange', rest)
  rest()
})()`
}

const LOOKS: readonly (readonly [Channel, Scheme])[] = [['beta', 'light'], ['beta', 'dark'], ['dev', 'light'], ['dev', 'dark']]

/** The pictures of each look, as the custom properties sky.css paints with. */
function pictureRules(): string {
  return LOOKS.map(([channel, scheme]) => {
    const { clouds, art, breath } = skyPictures(channel, scheme)
    const when = `html[data-channel='${channel}']${scheme === 'dark' ? "[data-theme='dark']" : ''}`
    return `${when}{--sky-clouds:${clouds};--sky-art:${art};--sky-breath:${breath}}`
  }).join('\n')
}

/** Writes the sky and the channel into a page's head. `setting` is VITE_SYNTAX_CHANNEL, or '' to tell from the address. */
export function writeChannelSky(html: string, setting: string): string {
  const css = readFileSync(new URL('./sky.css', import.meta.url), 'utf8')
  const script = channelScript(setting.trim().toLowerCase())
  return html.replace('</head>', () => `<style>${css}${pictureRules()}</style>\n<script>${script}</script>\n</head>`)
}
