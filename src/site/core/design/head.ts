// The first script of both designs' pages (vite.config.ts, scripts/classic.mjs): it opens the design this person chose.
// Classic is the last build before the new design, frozen, at /classic/. The address never decides: a /classic/ link
// opens the new design for everyone who did not choose Classic. No imports: Node reads this file as it is.

export const DESIGN_KEY = 'syntax.design.v1'
export const CLASSIC_BASE = '/classic/'
/** Both pages' line these scripts follow: after Dev's own storage is there, before anything is read from it. */
export const HEAD_START = '<meta charset="UTF-8" />'

/** Leaves for another page and keeps the rest of this one from loading: what follows <plaintext> is only text. */
function leaveFor(address: string): void {
  location.replace(address)
  document.write('<plaintext hidden>')
}

/** In today's page. `hasClassic` is false in a build that does not carry Classic, which then never sends anyone there. */
export function openChosenDesign(key: string, hasClassic: boolean, leave: typeof leaveFor): void {
  const page = location.pathname + location.search + location.hash
  if (/^\/classic(\/|$)/.test(location.pathname)) {
    history.replaceState(null, '', page.slice('/classic'.length).replace(/^\/*/, '/'))
    return
  }
  // An AI app is let in by today's Syntax only: its page has to keep up with the server.
  if (!hasClassic || location.pathname === '/connect') return
  try {
    if (localStorage.getItem(key) === 'classic') leave('/classic' + page)
  } catch {
    // Storage is blocked, so nothing was chosen.
  }
}

/** In Classic's page. It knows nothing of the address it is under, nor of what is newer than itself. */
export function liveBesideNew(key: string, leave: typeof leaveFor): void {
  const pageHere = () => location.pathname.slice('/classic'.length) || '/'
  let chosen: string | null = null
  try {
    chosen = localStorage.getItem(key)
  } catch {
    // Storage is blocked, so nothing was chosen.
  }
  if (chosen !== 'classic') return leave(pageHere() + location.search + location.hash)

  // Its sign-in and its old links write addresses from the top of the site.
  for (const name of ['pushState', 'replaceState'] as const) {
    const change = history[name]
    history[name] = function (state, unused, to) {
      let address = to
      if (to != null) {
        const url = new URL(to, location.href)
        if (url.origin === location.origin && !/^\/classic(\/|$)/.test(url.pathname)) address = '/classic' + url.pathname + url.search + url.hash
      }
      change.call(this, state, unused, address)
      showWayBack()
    }
  }

  // Dev keeps the same names under a prefix (core/dev/devHomeScript.ts).
  const setItem = Storage.prototype.setItem
  Storage.prototype.setItem = function (name, value) {
    let text = String(value)
    try {
      if (/(^|\/)syntax\.course\.state\.v1$/.test(name)) {
        // Which courses were started over, and when. Classic would drop it, and the old progress would come back.
        const before = this.getItem(name)
        if (before?.includes('"clearedCourses"')) text = JSON.stringify({ clearedCourses: JSON.parse(before).clearedCourses, ...JSON.parse(text) })
      } else if (/(^|\/)syntax\.welcome\.return\.v1$/.test(name)) {
        // The page to go back to after signing in, as Classic's own routes name it.
        const kept = JSON.parse(text)
        kept.route = String(kept.route).replace(/^\/classic(?=\/|$)/, '') || '/'
        if (kept.route === '/') return
        text = JSON.stringify(kept)
      }
    } catch {
      // Not what was expected: saved as it is.
    }
    setItem.call(this, name, text)
  }

  const back = document.createElement('button')
  back.id = 'new-design'
  back.type = 'button'
  back.textContent = 'New Design'
  back.onclick = () => {
    localStorage.removeItem(key)
    const here = pageHere()
    // Pages the new design does not have.
    location.assign(/^\/(settings\/(ai|community)|dev\/)/.test(here) ? '/' : here + location.search)
  }
  /** On Home and in Settings: nowhere near a lesson, a form or something being made. */
  function showWayBack() {
    back.hidden = !/^\/(settings(\/.*)?)?$/.test(pageHere())
  }
  addEventListener('popstate', showWayBack)
  addEventListener('DOMContentLoaded', () => {
    document.body.append(back)
    showWayBack()
  })
  addEventListener('load', () => {
    // Classic asks for its worker beside the page it opened on, which only its Home has.
    navigator.serviceWorker?.register('/classic/sw.js', { scope: '/classic/', updateViaCache: 'none' }).catch(() => {})
  })
}

const WAY_BACK_LOOK = `
#new-design{position:fixed;z-index:60;right:20px;bottom:20px;height:32px;padding:0 14px;border:0;border-radius:16px;background:#eef0f3;color:#3d424d;font:600 13px/1 'Plus Jakarta Sans Variable',system-ui,sans-serif;cursor:pointer}
/* On a phone the last thing on the page, in the room Classic keeps free above its bottom bar. */
@media (max-width:639px){#new-design{position:relative;right:auto;bottom:auto;display:block;height:44px;border-radius:22px;padding:0 20px;margin:0 auto 24px}
body:has(.sx-phone-bottom-dock) #new-design{margin:calc(-92px - env(safe-area-inset-bottom,0px)) auto calc(108px + env(safe-area-inset-bottom,0px))}}
#new-design[hidden]{display:none}
#new-design:focus-visible{outline:2px solid #1d55ee;outline-offset:2px}
html[data-theme='dark'] #new-design{background:#2a2d35;color:#d5d8df}`

const call = (fn: (...args: never[]) => void, ...args: string[]) => `<script>;(${fn.toString()})(${args.join(', ')})</script>`

export const newHead = (hasClassic: boolean) => call(openChosenDesign, JSON.stringify(DESIGN_KEY), String(hasClassic), leaveFor.toString())
export const classicHead = () => `${call(liveBesideNew, JSON.stringify(DESIGN_KEY), leaveFor.toString())}\n<style>${WAY_BACK_LOOK}</style>`
