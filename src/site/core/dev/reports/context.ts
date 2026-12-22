import { pages, words } from '@syntax-platform/course/reports'
import type { Line } from '@syntax-platform/course/reports'

export function maskNote(text: string) {
  return text.trim().toLowerCase().split(/\s+/).map(word => words.includes(word) ? word : '*').join(' ').slice(0, 160)
}

// A session-local ordinal lets us distinguish courses without copying their slugs.
const references = new Map<number, number>()
const salt = Math.floor(Math.random() * 2 ** 32)
function reference(value?: string) {
  if (!value) return 0
  let hash = salt
  for (const char of value) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  if (!references.has(hash)) references.set(hash, references.size + 1)
  return references.get(hash)!
}

export function routeContext(address: string) {
  const [first, second, third, fourth] = address.replace(/^\//, '').split(/[?#]/)[0].split('/')
  const course = first === 'course' ? reference(second) : 0
  const lesson = course && third === 'lesson' ? reference(fourth) : 0
  const path = !first ? 'home' : lesson ? 'lesson' : course ? 'course' : [first, second].filter(Boolean).join('/')
  return { page: pages.find(page => page === path) ?? 'other', course, lesson }
}

export function context(session: string): Omit<Line, 'kind'> {
  const ua = navigator.userAgent
  return {
    at: Date.now(), session, ...routeContext(location.pathname),
    browser: /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chromium' : /Safari/.test(ua) ? 'Safari' : 'Other',
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    width: innerWidth, height: innerHeight,
  }
}
