import { channelRule } from '../../channelSky/channelSky'
import { DEV_ACCOUNT, DEV_HOME_PREFIX, OFFLINE_KEY, REAL_ACCOUNT_KEY, SIGNED_OUT_KEY } from './devHomeKeys'

/**
 * Dev's own home in the browser (DECISIONS N1xxA). Everything Syntax saves goes through localStorage and sessionStorage,
 * so a Dev page gets its own pair of them, whose keys all live under `syntax-dev/`, before anything else on the page
 * runs. Nothing on that page can then read, change or clear what a real account saved at the same address: it has no
 * way to name it. The keys Syntax uses keep their names (saved.ts); only where they are kept differs.
 *
 * A tab that chose a real account, to test signing in, gets the browser's own storage as it is. When the browser will
 * not allow the swap, the page has no Dev home at all and works as before; it never half works.
 *
 * The idea, a home per place that outranks the live one, is from T3 Code (packages/shared/src/devHome.ts, MIT).
 *
 * The script for a page's head. `setting` is the channel the build was given, or '' to tell from the address.
 */
export function devHomeScript(setting: string): string {
  return `;(function () {
  var channel = ${channelRule(setting)}
  if (channel !== 'dev' && channel !== 'local') return
  var prefix = ${JSON.stringify(DEV_HOME_PREFIX)}
  function scoped(store) {
    function keys() {
      var own = []
      for (var i = 0; i < store.length; i++) {
        var key = store.key(i)
        if (key !== null && key.indexOf(prefix) === 0) own.push(key.slice(prefix.length))
      }
      return own
    }
    return {
      getItem: function (key) { return store.getItem(prefix + key) },
      setItem: function (key, value) { store.setItem(prefix + key, value) },
      removeItem: function (key) { store.removeItem(prefix + key) },
      clear: function () { keys().forEach(function (key) { store.removeItem(prefix + key) }) },
      key: function (index) { var key = keys()[index]; return key === undefined ? null : key },
      get length() { return keys().length },
    }
  }
  var were = {}
  try {
    var local = window.localStorage
    var session = window.sessionStorage
    var real = session.getItem(${JSON.stringify(REAL_ACCOUNT_KEY)}) === '1'
    if (!real) {
      ;[['localStorage', local], ['sessionStorage', session]].forEach(function (pair) {
        were[pair[0]] = Object.getOwnPropertyDescriptor(window, pair[0])
        Object.defineProperty(window, pair[0], { configurable: true, enumerable: true, value: scoped(pair[1]) })
        if (window[pair[0]] === pair[1]) throw new Error('not swapped')
      })
      // Another tab's change is heard under the name Syntax knows, and only when it is Dev's own.
      window.addEventListener('storage', function (event) {
        if (!event.isTrusted) return
        event.stopImmediatePropagation()
        if (event.key !== null && event.key.indexOf(prefix) !== 0) return
        window.dispatchEvent(new StorageEvent('storage', {
          key: event.key === null ? null : event.key.slice(prefix.length),
          oldValue: event.oldValue,
          newValue: event.newValue,
          url: event.url,
        }))
      }, true)
      // Kept before the start-up screen asks who is here, so it never draws Sign In for the dev account.
      if (window.localStorage.getItem(${JSON.stringify(SIGNED_OUT_KEY)}) !== '1' && !window.localStorage.getItem('syntax.account.v3'))
        window.localStorage.setItem('syntax.account.v3', ${JSON.stringify(JSON.stringify(DEV_ACCOUNT))})
      // States' Offline: the page acts as if the network were gone, from its first question on.
      if (window.sessionStorage.getItem(${JSON.stringify(OFFLINE_KEY)}) === '1')
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false } })
    }
    window.syntaxDevHome = { real: real, session: session }
  } catch (error) {
    for (var name in were) if (were[name]) Object.defineProperty(window, name, were[name])
    else delete window[name]
  }
})()`
}

/** First in the head: the start-up script below it already reads what is saved. */
export const writeDevHome = (html: string, setting: string): string => html.replace('<head>', () => `<head>\n<script>${devHomeScript(setting.trim().toLowerCase())}</script>`)
