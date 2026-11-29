// Import this first, then load TypeScript modules with a dynamic import.
// Bloub's sources import siblings without a file extension ("./decor"),
// which bundlers accept and Node does not, so this hook retries such
// relative imports with ".ts" and the original engine loads as is.
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context)
    } catch (error) {
      const relative = specifier.startsWith('./') || specifier.startsWith('../')
      if (relative && !/\.[cm]?[jt]sx?$/.test(specifier)) return nextResolve(`${specifier}.ts`, context)
      throw error
    }
  },
})
