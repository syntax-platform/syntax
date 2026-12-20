import { advice, pathText, type Problem } from './problems.js'

export const publicFixes = {
  'public-email': 'Remove the email address before publishing.',
  'public-phone': 'Remove the phone number before publishing.',
  'public-link': 'Remove the link or use a link to Syntax.',
  'public-name': 'Choose a name without a check mark or the words Official or Verified.',
  'public-post': 'Shorten the post to 500 characters or fewer.',
}

const email = /[^\s@]@[^\s@.]+(?:\.[^\s@.]+)+/u
// Plain numbers, thousands groups and dates are common in lessons.
const international = /\+[1-9](?:[ ().-]{0,3}\d){6,14}\b/
const local = /(?:\(\d{3}\) ?|\b\d{3}[ .-])\d{3}[ .-]\d{4}\b|\b\d{3}-\d{4}\b/
const badge = /[\u2713\u2714\u2705\u2611\u{1f5f8}]|\b(?:official|verified)\b/iu
// An address with a scheme, `www.`, or `//` followed by a host. `//` alone is a comment in most
// programming languages, so it is not a link.
const ADDRESS = String.raw`(?:[a-z][a-z0-9+.-]{0,15}:\/\/|(?<![\w:])\/\/(?=[\w-]+\.[\w-])|\bwww\.)[^\s<>"']*`
// A bare name must have a common domain ending and must not be a function call, a call's argument
// (Scanner(System.in)) or part of a dotted path.
const BARE = String.raw`(?<!\()\b[\w-]{1,63}\.(?:com|org|net|io|co|ca|us|uk|edu|gov|me|app|dev|ly|gg|xyz|info|ai|biz|de|fr|au|nz|in|jp)\b(?!\(|\.\w)[^\s<>"']*`
const link = new RegExp(`${ADDRESS}|${BARE}`, 'giu')
// In code a bare name is a package or a field (java.io, System.in), so only a full address counts.
const codeLink = new RegExp(ADDRESS, 'giu')

function outsideSyntax(text: string, site?: string, code = false) {
  for (const [raw] of text.matchAll(code ? codeLink : link)) {
    if (!site) return true
    const target = raw.replace(/[.,;!?)\]]$/, '')
    const url = target.includes('://') || target.startsWith('//') ? target : 'https://' + target
    if (!URL.canParse(url, site) || new URL(url, site).origin !== new URL(site).origin) return true
  }
  return false
}

/** Run after format checks. Only the picture above a question may use an external address. */
export function publicCheck(doc: unknown, site?: string): Problem[] {
  const problems: Problem[] = []
  function visit(value: unknown, path: (string | number)[]): void {
    if (Array.isArray(value)) return value.forEach((item, i) => visit(item, [...path, i]))
    if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) visit(item, [...path, key])
      return
    }
    if (typeof value !== 'string') return
    const at = pathText(path)
    const key = path.at(-1)
    const text = value.normalize('NFKC')
    const report = (code: keyof typeof publicFixes, message: string) => {
      problems.push({ at, message, ...advice(publicFixes, code) })
    }
    const picture = /^lessons\[\d+\]\.pages\[\d+\]\.before\[\d+\]\.picture$/.test(at) && text.startsWith('https://')
    if (email.test(text)) report('public-email', 'This contains an email address.')
    else if (international.test(text) || local.test(text)) report('public-phone', 'This looks like a phone number.')
    else if (!picture && outsideSyntax(text, site, key === 'code')) report('public-link', 'This link goes outside Syntax.')
    if (typeof key === 'string' && /^(?:name|displayName|author|teacher|teacherName|title)$/i.test(key) && badge.test(text))
      report('public-name', 'This name could be mistaken for an endorsement.')
    if ((key === 'post' || path.at(-2) === 'post') && Array.from(value).length > 500)
      report('public-post', 'This post is too long.')
  }
  visit(doc, [])
  return problems
}
