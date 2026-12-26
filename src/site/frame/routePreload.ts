import type { FocusEvent, PointerEvent } from 'react'

/** What a page is made of, each in a file of its own (lazyPage.ts). */
export interface PageFile {
  preload: () => Promise<void>
  /** It can be drawn now, or could not be had, which the page then says. */
  isReady: () => boolean
}

let filesOf: (path: string) => readonly PageFile[] = () => []

/** The list of pages says which files each address needs (pages/sitePages.tsx). */
export function filesOfPages(find: typeof filesOf): void {
  filesOf = find
}

const missingFor = (address: string) => filesOf(address.split('?')[0]!.replace(/(.)\/+$/, '$1')).filter(file => !file.isReady())

/** Settles when the page at this address can be drawn, or null when it can be drawn now. A page that fails settles too. */
export function pageFiles(address: string): Promise<unknown> | null {
  const missing = missingFor(address)
  return missing.length ? Promise.all(missing.map(file => file.preload())) : null
}

let draw: (address: string) => Promise<void> | null = () => null

/** Who can draw a page out of sight, once its files are in (pages/keptPages.tsx). */
export function drawsPages(next: typeof draw): () => void {
  draw = next
  return () => { draw = () => null }
}

/** Settles when the page at this address stands ready out of sight or has been waited for long enough, or null when nothing has to be waited for. */
export const pageDrawn = (address: string) => draw(address.split(/[?#]/)[0]!)

function preload(address: string): void {
  if (navigator.onLine !== false) for (const file of missingFor(address)) void file.preload()
}

/** For whatever leads to a page: pointed at, or reached with the keyboard, the page's files are fetched. */
export const routePreloadProps = (address: string) => ({
  onPointerEnter: (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'touch') preload(address)
  },
  onFocus: (_event: FocusEvent<HTMLElement>) => preload(address),
})
