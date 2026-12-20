import { buildAddresses } from '../../../address'

/** Where the app is, from the one setting in address.ts. */
export const APP = buildAddresses(process.env).app
export const GITHUB = 'https://github.com/syntax-platform/syntax'

/** A page of the website, under its base path. */
export function page(path = ''): string {
  return `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}${path}`
}
