/**
 * Puts the keyboard back where it belongs without lighting it up: browsers draw their ring after any key, also after the
 * Escape that closed something. The ring comes with the next Tab or arrow key (quietFocus.css).
 */
export function quietFocus(el: HTMLElement | null | undefined): void {
  if (!el) return
  el.dataset.quiet = ''
  el.focus({ preventScroll: true })
  const speak = () => {
    delete el.dataset.quiet
    window.removeEventListener('keydown', onKeyDown, true)
    el.removeEventListener('blur', speak)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Tab' || event.key.startsWith('Arrow')) speak()
  }
  window.addEventListener('keydown', onKeyDown, true)
  el.addEventListener('blur', speak)
}
