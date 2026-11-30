/// <reference types="vite/client" />
/// <reference types="es-module-shims" />

declare module 'eruda' {
  const eruda: {
    init: (opts?: Record<string, unknown>) => void
    destroy: () => void
    add: (plugin: unknown) => void
    position: (pos: { x: number; y: number }) => void
    get: (name?: string) => unknown
    show: (name?: string) => void
  }
  export default eruda
}

declare module 'eruda-monitor' {
  const erudaMonitor: unknown
  export default erudaMonitor
}

declare module 'eruda-touches' {
  const erudaTouches: unknown
  export default erudaTouches
}

declare module 'virtual:syntax/host-modules' {
  /** Host module specifier to the absolute URL of its shim (V1 runtime). */
  export const hostModules: Record<string, string>
}
