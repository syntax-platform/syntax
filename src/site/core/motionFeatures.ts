// The animation engine for framer-motion's `m` components. Loaded after the
// first paint by LazyMotion in main.tsx, so it never blocks the first screen.
// domMax because the Library and the phone tabs use shared layout animations.
export { domMax as default } from 'framer-motion'
