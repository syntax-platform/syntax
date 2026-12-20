import { devHomeScript } from '../core/dev/devHomeScript'
import { REAL_ACCOUNT_KEY } from '../core/dev/devHomeKeys'

/** Gives the test page a Dev home, by running the very script a Dev page runs first. Call the answer to take it off. */
export function openDevHome({ real = false, setting = 'local' } = {}): () => void {
  const kept = (['localStorage', 'sessionStorage'] as const).map(name => [name, Object.getOwnPropertyDescriptor(window, name)] as const)
  if (real) sessionStorage.setItem(REAL_ACCOUNT_KEY, '1')
  // eslint-disable-next-line no-new-func
  new Function(devHomeScript(setting))()
  return () => {
    for (const [name, was] of kept) {
      if (was) Object.defineProperty(window, name, was)
      else delete (window as unknown as Record<string, unknown>)[name]
    }
    delete (navigator as { onLine?: boolean }).onLine
    delete window.syntaxDevHome
  }
}
