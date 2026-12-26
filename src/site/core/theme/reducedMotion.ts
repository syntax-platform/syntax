import { mediaIs } from '../media'

/** Whether the device asks for less motion. Safe during SSR and tests without matchMedia. */
export const prefersReducedMotion = (): boolean => mediaIs('(prefers-reduced-motion: reduce)')
