import { parentOf } from '../shell/place'
import { isRefresh, keep, readKept, saveKept } from './kept'

/**
 * A refresh is not an opening: you stay where you are. As the page is left, its picture is kept for this tab, with how far
 * down each list was. index.html draws it as the very first frame, where the browser still shows the old page, and
 * `leaveBoot` (boot.ts) takes it away once the real page stands under it and has nothing left to wait for.
 */
const STILL_KEY = 'syntax.still.v1'

/** A list that is scrolled, by its first class and which one of them it is. */
type Depth = [name: string, index: number, top: number, left: number]

export interface Still {
  /** The address, the window's width and the theme it is a picture of. */
  at: string
  width: number
  theme: string
  /** Where the arrow leads for someone who came straight here. */
  up: string
  css: string
  html: string
  y: number
  lists: Depth[]
}

const LISTS = 'lists'
/** Longer than this and it is not kept, so leaving a page is never slow. */
const MOST = 1_500_000
let kept = true

/** The next load is a new screen and not this one again, as after signing in. */
export function forgetStill(): void {
  kept = false
  try {
    sessionStorage.removeItem(STILL_KEY)
  } catch {
    // Nothing was kept.
  }
}

/** Pages kept out of sight (pages/keptPages.tsx) are no part of what was on the screen. */
const AWAY = '[hidden], [data-asleep]'

/** What is on the screen. To ask anything about a page out of sight has the browser lay it out, and the refresh waits for that. */
function onScreen(root: HTMLElement): HTMLElement[] {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, el => ((el as Element).matches(AWAY) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT))
  const found: HTMLElement[] = []
  while (walk.nextNode()) found.push(walk.currentNode as HTMLElement)
  return found
}

function scrolledLists(root: HTMLElement, shown: readonly HTMLElement[]): Depth[] {
  return shown.flatMap<Depth>(el => {
    if (!el.classList.length || (!el.scrollTop && !el.scrollLeft)) return []
    const name = `.${CSS.escape(el.classList[0]!)}`
    return [[name, [...root.querySelectorAll(name)].indexOf(el), el.scrollTop, el.scrollLeft]]
  })
}

function picture(root: HTMLElement, shown: ReadonlySet<Element>): string {
  const copy = root.cloneNode(true) as HTMLElement
  const drawn = [...root.querySelectorAll('canvas')]
  copy.querySelectorAll('canvas').forEach((canvas, i) => {
    const image = document.createElement('img')
    for (const { name, value } of canvas.attributes) image.setAttribute(name, value)
    image.width = canvas.width
    image.height = canvas.height
    image.decoding = 'sync'
    try {
      if (shown.has(drawn[i]!) && drawn[i]!.offsetParent !== null) image.src = drawn[i]!.toDataURL()
    } catch {
      // A picture from elsewhere cannot be read back; its place stays empty until the page is there.
    }
    canvas.replaceWith(image)
  })
  // A picture from this device has an address that ends with the page. Its place stays empty, not broken.
  copy.querySelectorAll('img[src^="blob:"]').forEach(image => {
    image.removeAttribute('src')
    image.setAttribute('alt', '')
  })
  const fields = [...root.querySelectorAll('input')]
  copy.querySelectorAll('input').forEach((field, i) => {
    if (field.type === 'password') return
    field.setAttribute('value', fields[i]!.value)
    field.toggleAttribute('checked', fields[i]!.checked)
  })
  copy.querySelectorAll(`script, iframe, ${AWAY}, .sx-door, [data-testid="site-toaster"]`).forEach(el => el.remove())
  copy.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'))
  return copy.innerHTML
}

/** The styles the page stands on: its files by address, which the browser still holds, and the rest as they are. */
function styles(): string {
  return [...document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"], body style, head style:not([data-start])')]
    .map(el => (el instanceof HTMLLinkElement ? `<link rel="stylesheet" href="${el.href.replaceAll('"', '%22')}">` : `<style>${el.textContent}</style>`))
    .join('')
}

function takeStill(): void {
  const root = document.getElementById('root')
  // A second refresh before the first is over leaves the picture there was.
  if (!root || !kept || document.getElementById('boot')) return
  const shown = onScreen(root)
  const lists = scrolledLists(root, shown)
  keep(LISTS, lists)
  keep('y', window.scrollY)
  saveKept()
  try {
    const still: Still = {
      at: window.location.pathname + window.location.search,
      width: window.innerWidth,
      theme: document.documentElement.dataset.theme ?? '',
      up: parentOf(window.location.pathname),
      css: styles(),
      html: picture(root, new Set(shown)),
      y: window.scrollY,
      lists,
    }
    const text = JSON.stringify(still)
    if (text.length > MOST) return forgetStill()
    sessionStorage.setItem(STILL_KEY, text)
  } catch {
    forgetStill()
  }
}

if (typeof window !== 'undefined') window.addEventListener('pagehide', takeStill)

/** Puts the page and every list in it back to where they were. True once they are all there. */
export function restoreDepths(): boolean {
  if (!isRefresh) return true
  const root = document.getElementById('root')
  const y = readKept('y', 0)
  if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y })
  let there = Math.abs(window.scrollY - y) <= 1
  for (const [name, index, top, left] of readKept<Depth[]>(LISTS, [])) {
    const list = root?.querySelectorAll<HTMLElement>(name)[index]
    list?.scrollTo({ top, left })
    if (!list || Math.abs(list.scrollTop - top) > 1) there = false
  }
  return there
}

/** Something on the page in front is still on its way. */
export const isWaiting = (): boolean =>
  [...document.querySelectorAll('#root [aria-busy="true"], #root .is-waiting')].some(el => !el.closest(`${AWAY}, [inert], .sx-home[data-state="away"]`))
