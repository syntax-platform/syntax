import type { HomeScope } from '../components/AppRail'

/** The course tab in a query string. Anything else is All courses. */
export function scopeFromSearch(search: string): HomeScope {
  const wanted = new URLSearchParams(search).get('scope')
  if (wanted === 'mine' || wanted === 'shared') return wanted
  if (wanted?.startsWith('ws:')) return `ws:${wanted.slice(3)}`
  return 'all'
}

/**
 * The same address with the course tab written in, and the one-shot
 * `workspace=new` taken off. All courses leaves `scope` out.
 */
export function hrefForScope(href: string, scope: HomeScope): string {
  const url = new URL(href, 'http://course.local')
  url.searchParams.delete('workspace')
  if (scope === 'all') url.searchParams.delete('scope')
  else url.searchParams.set('scope', scope)
  return `${url.pathname}${url.search}${url.hash}`
}
