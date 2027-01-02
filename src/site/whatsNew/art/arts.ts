import { lazy, type LazyExoticComponent } from 'react'
import type { ArtName } from './names'

/** Each has the real thing from Syntax in it, and is fetched when a change shows it. */
export const ARTS: Readonly<Record<ArtName, LazyExoticComponent<() => React.JSX.Element>>> = {
  robot: lazy(() => import('./RobotArt')),
  graph: lazy(() => import('./GraphArt')),
}
