import { readFileSync } from 'node:fs'
import { PLANS, SKY_PICTURES } from './skyArt'

/** The sky's own colour (--sky in sky.css), worn by an iPhone's status bar above the bar. */
const SKY = { beta: '#08061a', dev: '#030b10' }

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

/** Names the channel on the page (<html data-channel>). On the public site it names nothing, and the bar is as it always is. */
export function channelScript(setting: string): string {
  return `;(function () {
  var channel = ${channelRule(setting)}
  if (channel === 'stable') return
  if (channel === 'local') channel = 'dev'
  document.documentElement.dataset.channel = channel
  var color = document.querySelector('meta[name="theme-color"]')
  if (color) color.setAttribute('content', ${JSON.stringify(SKY)}[channel])
})()`
}

/** Writes the sky and the channel into a page's head. `setting` is VITE_SYNTAX_CHANNEL, or '' to tell from the address. */
export function writeChannelSky(html: string, setting: string): string {
  const css = readFileSync(new URL('./sky.css', import.meta.url), 'utf8')
  const pictures = (['beta', 'dev'] as const).map(look => `html[data-channel='${look}']{--sky-pictures:${SKY_PICTURES[look]}}`).join('\n')
  const script = channelScript(setting.trim().toLowerCase())
  return html.replace('</head>', () => `<style>${css}${pictures}html[data-channel='dev']{--sky-plans:${PLANS}}</style>\n<script>${script}</script>\n</head>`)
}
