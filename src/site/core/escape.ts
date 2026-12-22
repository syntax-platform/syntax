import { useEffect, useLayoutEffect, useRef } from 'react'

/**
 * Escape takes you one step out, and this is the only place that listens for it. What is open says so while it is open, and
 * the last one to open gets the press. Then a field: one you search with is emptied, and any other is left. Then the page:
 * its own way out. One press is one step, and holding the key down is one press.
 */
type Step = () => void

const opened: Step[] = []
const pages: Step[] = []

/** Windows, menus and questions that are not in the stack yet (ui/sheet, ui/menu, ui/dialog) take the key themselves. */
const others = () => document.querySelectorAll('[role="dialog"], [role="menu"]').length
const under = new WeakMap<Step, number>()

const put = (stack: Step[], step: Step) => {
  stack.push(step)
  if (stack === opened) under.set(step, others())
  return () => {
    const at = stack.lastIndexOf(step)
    if (at >= 0) stack.splice(at, 1)
  }
}

/** Puts something that is open on top; what it gives back takes it off again. In a component, `useEscape`. */
export const onEscape = (close: Step): (() => void) => put(opened, close)

const FIELD = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="color"], [type="file"]), textarea, select, [contenteditable="true"], [contenteditable=""]'

function empty(field: HTMLInputElement): void {
  // React only hears of a value that was set the browser's own way.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, '')
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

/** One step out from wherever the key was pressed. False when there is none. */
export function stepOut(target: EventTarget | null): boolean {
  const field = target instanceof HTMLElement ? target.closest<HTMLElement>(FIELD) : null
  if (field instanceof HTMLInputElement && field.type === 'search' && field.value) empty(field)
  else if (opened.length) opened.at(-1)!()
  else if (field) field.blur()
  else if (pages.length) pages.at(-1)!()
  else return false
  return true
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    if (others() > (opened.length ? under.get(opened.at(-1)!)! : 0)) return
    if (event.repeat || stepOut(event.target)) event.preventDefault()
  })
}

function useStep(stack: Step[], active: boolean, step: Step): void {
  const latest = useRef(step)
  useLayoutEffect(() => {
    latest.current = step
  })
  useEffect(() => (active ? put(stack, () => latest.current()) : undefined), [stack, active])
}

/** While `open`, Escape closes this, unless something has opened over it since. */
export const useEscape = (open: boolean, close: Step): void => useStep(opened, open, close)

/** The way out of a page, when nothing is open on it. None where there is nowhere further out. */
export const usePageEscape = (step: Step | null): void => useStep(pages, step !== null, () => step?.())
