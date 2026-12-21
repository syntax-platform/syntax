import { readFileSync } from 'node:fs'
import { skyPictures, type Channel, type Scheme } from './skyArt'

/** The cut-off of older-channel-key (packages/course/src/retiring.ts), here because this runs before anything loads. */
export const OLDER_CHANNEL_KEY_CUT_OFF = Date.parse('2027-01-21T00:00:00Z')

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
 * Names the channel on the page (<html data-channel>) before anything is drawn.
 * Also handles cross-subdomain channel handoffs (`?channel=beta` / `?channel=stable`) and automatic
 * redirect from hosted Stable (`app.<domain>`) to Beta (`beta.<domain>`) before first paint when
 * the learner opted into Beta. On Dev and Beta it also gives an iPhone's status bar the sky's colour
 * (`--sky-status`, which colorMode.ts keeps up when the scheme changes) and rests the sky's breath
 * while the page is hidden.
 */
export function channelScript(setting: string): string {
  return `;(function () {
  var channel = ${channelRule(setting)}
  try {
    var host = (location.hostname || '').toLowerCase()
    var search = location.search || ''
    var isAppHost = /^app\\.[^.]+\\./.test(host)
    var isBetaHost = /^beta\\.[^.]+\\./.test(host)
    var rootDomain = isAppHost ? '.' + host.slice(4) : isBetaHost ? '.' + host.slice(5) : ''
    var secureAttr = location.protocol === 'https:' ? '; Secure' : ''
    var savePref = function (pref) {
      try { localStorage.setItem('syntax.channel-preference.v1', pref) } catch (e) {}
      try {
        document.cookie = 'syntax_channel=' + pref + '; Path=/; Max-Age=31536000; SameSite=Lax' + (rootDomain ? '; Domain=' + rootDomain : '') + secureAttr
      } catch (e) {}
    }
    var explicit = null
    if (search && typeof URLSearchParams !== 'undefined') {
      var params = new URLSearchParams(search)
      var param = params.get('channel')
      if (param === 'beta' || param === 'stable') {
        explicit = param
        savePref(param)
        params.delete('channel')
        var nextSearch = params.toString()
        var cleanUrl = (location.pathname || '/') + (nextSearch ? '?' + nextSearch : '') + (location.hash || '')
        if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
          history.replaceState(null, '', cleanUrl)
        }
      }
    }
    if (channel === 'stable' && isAppHost && explicit !== 'stable') {
      var pref = explicit
      if (!pref) {
        try {
          pref = localStorage.getItem('syntax.channel-preference.v1')
          // Retiring (older-channel-key): read until its cut-off; the app moves it to the key above once it starts.
          if (!pref && Date.now() < ${OLDER_CHANNEL_KEY_CUT_OFF} && localStorage.getItem('syntax.channel.preferred.v1') === 'beta') pref = 'beta'
        } catch (e) {}
      }
      if (!pref && typeof document.cookie === 'string') {
        var m = /(?:^|;\\s*)syntax_channel=(beta|stable)(?:;|$)/.exec(document.cookie)
        if (m) pref = m[1]
      }
      if (pref === 'beta') {
        var blocked = false
        try {
          var lastAt = Number(sessionStorage.getItem('syntax.channel-redirect-at') || '0')
          if (lastAt && Date.now() - lastAt < 4000) blocked = true
          else sessionStorage.setItem('syntax.channel-redirect-at', String(Date.now()))
        } catch (e) {}
        if (!blocked && typeof location.replace === 'function') {
          var port = location.port ? ':' + location.port : ''
          location.replace((location.protocol || 'https:') + '//beta.' + host.slice(4) + port + (location.pathname || '/') + (location.search || '') + (location.hash || ''))
          return
        }
      }
    }
  } catch (e) {}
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
