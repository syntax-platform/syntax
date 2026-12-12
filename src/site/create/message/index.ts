import { change, first } from './write'
import { read } from './read'
import type { MessageWriter } from '../contract'

export const messageWriter: MessageWriter = { first, change, read }

export type { AnswerShape } from './write'
export { writeFirst, ASK_SHAPE, isOwnMessage } from './write'
