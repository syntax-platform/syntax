import {
  SEMA_REST_COMMA_PATHS,
  type SemaExpressionName,
  type SemaShapeName,
  type SemaTailName,
  type StateId,
} from './bloub'
import {
  MIN_SEMA_SIZE,
  PixelSema,
  type PixelSemaLookPoint,
  type PixelSemaProps,
  type PixelSemaSkin,
  type PixelSemaState,
  type PixelSemaVariant,
} from './pixel/PixelSema'
import { useSemaLook } from './semaLook'

export type { SemaExpressionName, SemaShapeName, SemaTailName, StateId }
export type SemaState = PixelSemaState
export type SemaLookPoint = PixelSemaLookPoint
export type SemaSkin = PixelSemaSkin
export type SemaVariant = PixelSemaVariant
export type SemaProps = PixelSemaProps

export { MIN_SEMA_SIZE, PixelSema, SEMA_REST_COMMA_PATHS }

/**
 * The one Sema every page draws. It wears the learner's look (semaLook.tsx) for whatever shape, tail or expression the
 * place does not give itself.
 */
export function Sema(props: SemaProps) {
  const look = useSemaLook()
  return <PixelSema {...props} shape={props.shape ?? look.shape} tail={props.tail ?? look.tail} expression={props.expression ?? look.expression} />
}
