import { buildAddresses } from '../../../address'

/** Where the website and the app are, from the one setting in address.ts. */
export const ADDRESSES = buildAddresses(process.env)

export const APP = ADDRESSES.app
export const GITHUB = 'https://github.com/syntax-platform/syntax'

/** A page of the website, under its base path. */
export function page(path = ''): string {
  return `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}${path}`
}
