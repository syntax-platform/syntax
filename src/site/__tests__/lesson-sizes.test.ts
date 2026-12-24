import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const SITE = join(process.cwd(), 'src/site')

it('keeps every size that follows the phone in lesson/sizes.css', () => {
  const own = (readdirSync(SITE, { recursive: true }) as string[])
    .filter(file => file.endsWith('.css') && !file.endsWith(join('lesson', 'sizes.css')))
    .filter(file => readFileSync(join(SITE, file), 'utf8').includes('var(--fit'))
  expect(own).toEqual([])
})
