import { advice, pathText, type Problem } from './problems.js'

export const publicFixes = {
  'public-email': 'Remove the email address before publishing.',
  'public-phone': 'Remove the phone number before publishing.',
  'public-name': 'Choose a name without a check mark or the words Official or Verified.',
  'public-post': 'Shorten the post to 500 characters or fewer.',
}

const email = /[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+/u
// Plain numbers, thousands groups and dates are common in lessons.
const international = /\+[1-9](?:[ ().-]{0,3}\d){6,14}\b/
const local = /(?:\(\d{3}\) ?|\b\d{3}[ .-])\d{3}[ .-]\d{4}\b|\b\d{3}-\d{4}\b/
const badge = /[\u2713\u2714\u2705\u2611\u{1f5f8}]|\b(?:official|verified)\b/iu

// Where a problem is, in the words a person uses: `Lesson 2 "Loops", page 3`.
function placeOf(doc: unknown, path: (string | number)[]): string {
  const [lessons, li, pages, pi] = path
  if (lessons !== 'lessons' || typeof li !== 'number') return ''
  const lesson = (doc as { lessons?: { name?: unknown }[] }).lessons?.[li]
  const named = typeof lesson?.name === 'string' && lesson.name ? ` "${lesson.name}"` : ''
  return `Lesson ${li + 1}${named}${pages === 'pages' && typeof pi === 'number' ? `, page ${pi + 1}` : ''}: `
}

// The words that were found, with a little around them, so the person can find them. A private detail
// (an email address, a phone number) is shown as ••• so it is never copied into a message or a log.
function wordsAt(text: string, pattern: RegExp, hide = false): string {
  const found = pattern.exec(text)
  if (!found) return ''
  const from = Math.max(0, found.index - 20)
  const to = Math.min(text.length, found.index + found[0].length + 20)
  let words = hide ? text.slice(from, found.index) + '•••' + text.slice(found.index + found[0].length, to) : text.slice(from, to)
  // Never cut a word in half: drop a partly shown word at either end.
  if (from > 0) words = words.replace(/^\S*\s/, '')
  if (to < text.length) words = words.replace(/\s\S*$/, '')
  return `"${from > 0 ? '...' : ''}${words.replace(/\s+/g, ' ').trim()}${to < text.length ? '...' : ''}" `
}

/** Run after format checks. Lesson text is never drawn as a link, so an address in it is only words. */
export function publicCheck(doc: unknown): Problem[] {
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
    const place = placeOf(doc, path)
    const report = (code: keyof typeof publicFixes, message: string) => {
      problems.push({ at, message: place + message, ...advice(publicFixes, code) })
    }
    if (email.test(text)) report('public-email', `${wordsAt(text, email, true)}contains an email address.`)
    else if (international.test(text) || local.test(text))
      report('public-phone', `${wordsAt(text, international.test(text) ? international : local, true)}looks like a phone number.`)
    if (typeof key === 'string' && /^(?:name|displayName|author|teacher|teacherName|title)$/i.test(key) && badge.test(text))
      report('public-name', `${wordsAt(text, badge)}could be mistaken for an endorsement.`)
    if ((key === 'post' || path.at(-2) === 'post') && Array.from(value).length > 500)
      report('public-post', 'This post is too long.')
  }
  visit(doc, [])
  return problems
}
