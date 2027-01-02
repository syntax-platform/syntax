import type { IconName } from '@syntax-platform/course/icons'
import { DRAWN } from './drawn'
import type { Icon } from './pixelize'
import { THINGS } from './things'

/** Every icon a course can have, by what is seen on it. */
export const ICONS = { ...DRAWN, ...THINGS } satisfies Record<IconName, Icon>
