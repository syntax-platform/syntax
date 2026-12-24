import { execSync } from 'node:child_process'
import { ADDRESS, addressesFor, buildAddresses } from '../../../address'

const addresses = buildAddresses(process.env)

/**
 * Where the app is, from the one setting in address.ts. On the same host as the website it is a path, so a preview or a
 * build served anywhere opens its own app beside it, never the live one.
 */
export const APP = addresses.websiteBase === '/' ? addresses.app : addresses.appBase
export const GITHUB = 'https://github.com/syntax-platform/syntax'

/** What a person gives their AI to reach Syntax: the course server's `/mcp`, beside the app on the same domain. */
export const MCP = `${process.env.VITE_SYNTAX_SERVER_URL?.trim().replace(/\/+$/, '') || addressesFor(ADDRESS).app.replace('//app.', '//api.').replace(/\/$/, '')}/mcp`

/** The commit the website was built from, marked on each page as the app's is, so the two can be told apart. */
export const COMMIT = (process.env.VITE_SYNTAX_COMMIT ?? '').trim() || commitHere()

function commitHere(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'unknown'
  }
}

/** A page of the website, under its base path. */
export function page(path = ''): string {
  return `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}${path}`
}
