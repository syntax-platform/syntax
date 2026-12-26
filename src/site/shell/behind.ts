import { createContext, useContext } from 'react'

/**
 * Whether this stands finished behind the colour that is growing over the window, before anyone can see it. All that takes
 * time is done there: it is drawn, measured and given its sizes. What answers a person waits until it is in sight: keys,
 * Escape, the focus, notices, and anything that says the lesson was opened.
 */
export const Behind = createContext(false)
export const useBehind = (): boolean => useContext(Behind)

/** Whether it is made before anyone asked for it. What takes many steps then takes them one at a time, each in a quiet moment. */
export const Unhurried = createContext(false)
export const useUnhurried = (): boolean => useContext(Unhurried)
