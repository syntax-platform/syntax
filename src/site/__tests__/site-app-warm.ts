import { beforeAll } from 'vitest'

let warmed: Promise<void> | undefined

beforeAll(async () => {
  if (!warmed) {
    const { SPLIT_PAGES } = await import('../SiteApp')
    warmed = Promise.all(SPLIT_PAGES.map(page => page.preload())).then(() => undefined)
  }
  await warmed
})

export { SiteApp } from '../SiteApp'