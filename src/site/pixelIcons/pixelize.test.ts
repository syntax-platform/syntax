import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { ICONS } from './icons'
import { pixelize } from './pixelize'

/** Every icon at rest and on its way. Changes only when an icon is drawn another way: look at it, then put the new one here. */
const DRAWN = 'e3b75e915b6f806a'

it('draws every icon as it was looked at', () => {
  const all = createHash('sha256')
  for (const [name, icon] of Object.entries(ICONS)) for (const at of [0, 0.3, 0.7]) all.update(name).update(pixelize(icon, at))
  expect(all.digest('hex').slice(0, 16)).toBe(DRAWN)
})
