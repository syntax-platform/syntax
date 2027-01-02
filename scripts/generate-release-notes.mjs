#!/usr/bin/env node
/**
 * Writes what GitHub says of a release.
 *
 * Somebody wrote what is new (src/site/whatsNew/updates.json, by the skill write-an-update): those are the words, the
 * same as in the app and on the website, and under them who made it.
 *
 * Nobody did: the commits are summarised instead, which never fails a release and never reads as well. By
 * OPENAI_API_KEY, GEMINI_API_KEY or GitHub Models, whichever answers first, or else from the titles alone.
 *
 * Either way the whole list of changes is folded up at the end, and only the makers of the release are named with an
 * @ that GitHub turns into a link. Any other, such as `@types/node`, would call a stranger.
 */

import { execFileSync } from 'node:child_process'
import { renameSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { readUpdates } from './whats-new.mjs'

const PULL_REQUEST_NUMBER = /\(#(\d+)\)$/
const PULL_REQUEST_BODY_LIMIT = 300

const SUMMARY_INSTRUCTIONS = `Write up to 7 bullet points for the Syntax release notes.

Give a feature a bullet only when it lets learners or course authors do something they could not do before, removes a real limitation they hit in normal use, or meaningfully improves Home, Library, Create, Canvas Workspace, Lesson Player, Sema, Extensions, or MCP Connect. Judge the real user outcome, regardless of commit prefix.

Lead with new capabilities. Give a bug fix its own bullet only when it prevented data loss, fixed a security hole, or fixed a core workflow learners could not complete. Leave routine fixes, small polish, and isolated edge cases in the remaining bug-fix count. Skip internal CI work, refactors, docs-only edits, tests, and dependency bumps. Group related commits into one bullet when they deliver the same user outcome. Seven is a ceiling; stop when qualifying changes run out, even if that leaves zero bullets.

Each bullet has a short feature name and one sentence of at most 20 words describing what now works. Use product names learners see in Syntax (Home, Library, Create, Canvas Workspace, Lesson Player, Sema, Extensions, MCP Connect) and omit internal implementation details. Never say "Plugins" (say "Extensions"). No title, headings, introduction, PR numbers, hype, or em dashes.

Return valid JSON only with a "highlights" array. Each item must have:
- "label": plain text feature name without trailing period
- "detail": one plain-English sentence
- "commits": non-empty array of integer 1-based bracketed commit numbers it covers`

const BETA_SUMMARY_INSTRUCTIONS = `Write 1 to 5 bullet points for a Syntax Beta update.

This is a Beta build with a small set of recent changes. Cover the user-visible features, fixes, and speedups in these commits so Beta testers know what changed and what to try. Group related commits into one bullet when they deliver the same user outcome. Skip internal CI-only or test-only edits unless nothing else changed.

Each bullet has a short feature name and one sentence of at most 20 words describing what now works. Use product names learners see in Syntax (Home, Library, Create, Canvas Workspace, Lesson Player, Sema, Extensions, MCP Connect, What's New) and omit internal implementation details. Never say "Plugins" (say "Extensions"). No title, headings, introduction, PR numbers, hype, or em dashes.

Return valid JSON only with a "highlights" array. Each item must have:
- "label": plain text feature name without trailing period
- "detail": one plain-English sentence
- "commits": non-empty array of integer 1-based bracketed commit numbers it covers`

function instructionsForChannel(channel) {
  return channel === 'beta' ? BETA_SUMMARY_INSTRUCTIONS : SUMMARY_INSTRUCTIONS
}

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith('--')) continue
    const key = arg.slice(2)
    const next = argv[i + 1]
    if (next === undefined || next.startsWith('--')) {
      out[key] = 'true'
    } else {
      out[key] = next
      i++
    }
  }
  return out
}

function runCmd(cmd, args) {
  return execFileSync(cmd, args, {
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  })
}

function extractPrNumber(subject) {
  const match = PULL_REQUEST_NUMBER.exec(subject.trim())
  return match ? Number(match[1]) : undefined
}

function trimPullRequestBody(body, limit = PULL_REQUEST_BODY_LIMIT) {
  if (!body) return ''
  const [prose = ''] = body.split(/\n#+\s*(?:Verification|Test|Testing|Screenshots|Checklist)\b/i)
  const text = prose
    .split('\n')
    .filter(line => line.trim() !== '' && !/^\s*[!|#<]/.test(line))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > limit ? `${text.slice(0, limit)}...` : text
}

function readCommits(previousTag, ref) {
  const range = previousTag ? `${previousTag}..${ref}` : ref
  const raw = runCmd('git', ['log', '--reverse', '--no-merges', '--format=%s%x1f%an', range])
  return raw
    .split('\n')
    .filter(line => line.trim() !== '')
    .map(line => {
      const [subject = '', authorName = ''] = line.split('\x1f')
      return { subject: subject.trim(), authorName: authorName.trim() }
    })
}

function readPullRequests(repository, numbers) {
  const map = new Map()
  if (!repository || numbers.length === 0) return map
  const [owner, name] = repository.split('/')
  if (!owner || !name) return map

  for (let start = 0; start < numbers.length; start += 80) {
    const batch = numbers.slice(start, start + 80)
    const fields = batch
      .map(
        n =>
          `pr${n}: pullRequest(number: ${n}) { body additions deletions changedFiles author { __typename login ... on User { name } } }`,
      )
      .join('\n')
    const query = `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${fields} } }`
    try {
      const raw = runCmd('gh', [
        'api',
        'graphql',
        '-f',
        `query=${query}`,
        '-f',
        `owner=${owner}`,
        '-f',
        `name=${name}`,
      ])
      const parsed = JSON.parse(raw)
      const repoData = parsed?.data?.repository ?? {}
      for (const [alias, pr] of Object.entries(repoData)) {
        if (pr) map.set(Number(alias.slice(2)), pr)
      }
    } catch (err) {
      console.warn('[release-notes] Could not fetch PR metadata via GraphQL:', err.message)
    }
  }
  return map
}

function readFullChangelog({ repository, tag, ref, previousTag, commits, pullRequests }) {
  const isTagName = Boolean(previousTag && /^v\d/.test(previousTag))
  if (repository && (!previousTag || isTagName)) {
    try {
      const args = [
        'api',
        `repos/${repository}/releases/generate-notes`,
        '-f',
        `tag_name=${tag}`,
        '-f',
        `target_commitish=${ref}`,
      ]
      if (isTagName) {
        args.push('-f', `previous_tag_name=${previousTag}`)
      }
      const raw = runCmd('gh', args)
      const body = JSON.parse(raw)?.body ?? ''
      if (body.trim()) return body
    } catch (err) {
      console.warn('[release-notes] Falling back to git log changelog:', err.message)
    }
  }
  if (!commits || commits.length === 0) return ''
  return commits
    .map(commit => {
      const prNum = extractPrNumber(commit.subject)
      const author = prNum !== undefined ? pullRequests?.get(prNum)?.author : undefined
      const login = author && author.__typename !== 'Bot' && !author.login?.endsWith('[bot]') ? author.login : ''
      const by = login ? ` by @${login}` : commit.authorName ? ` by ${commit.authorName}` : ''
      return `- ${commit.subject}${by}`
    })
    .join('\n')
}

export function countContributors(commits, pullRequests) {
  const people = new Set()
  const prAuthorNames = new Set()
  const directAuthors = []

  for (const commit of commits) {
    const prNum = extractPrNumber(commit.subject)
    const author = prNum !== undefined ? pullRequests.get(prNum)?.author : undefined
    if (!author) {
      directAuthors.push(commit.authorName)
      continue
    }
    if (author.__typename === 'Bot' || author.login?.endsWith('[bot]')) continue
    people.add(author.login)
    prAuthorNames.add(commit.authorName)
    if (author.name) prAuthorNames.add(author.name)
  }

  for (const name of directAuthors) {
    if (name && !name.endsWith('[bot]') && !prAuthorNames.has(name)) {
      people.add(name)
    }
  }
  return Math.max(people.size, commits.length > 0 ? 1 : 0)
}

function buildSummaryInput(commits, pullRequests) {
  return commits
    .map((commit, idx) => {
      const source = `[${idx + 1}] ${commit.subject}`
      const prNum = extractPrNumber(commit.subject)
      const pr = prNum !== undefined ? pullRequests.get(prNum) : undefined
      if (!pr) return source
      const line = `${source} [+${pr.additions} -${pr.deletions}, ${pr.changedFiles} files]`
      const body = trimPullRequestBody(pr.body)
      return body ? `${line}\n  > ${body}` : line
    })
    .join('\n')
}

function parseHighlightsJson(text) {
  if (!text) return null
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  try {
    const parsed = JSON.parse(cleaned)
    if (!parsed || !Array.isArray(parsed.highlights)) return null
    const valid = []
    for (const item of parsed.highlights) {
      if (
        item &&
        typeof item.label === 'string' &&
        item.label.trim() &&
        typeof item.detail === 'string' &&
        item.detail.trim() &&
        Array.isArray(item.commits) &&
        item.commits.length > 0 &&
        item.commits.every(n => Number.isInteger(n) && n >= 1)
      ) {
        valid.push({
          label: item.label.trim().replace(/\u2014/g, ', ').replace(/\.$/, ''),
          detail: item.detail.trim().replace(/\u2014/g, ', '),
          commits: item.commits,
        })
      }
    }
    return valid
  } catch {
    return null
  }
}

async function summarizeWithOpenAI(input, instructions) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) return null
  const model = process.env.SYNTAX_RELEASE_MODEL || 'gpt-4.1-mini'
  const res = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      instructions,
      text: { format: { type: 'json_object' } },
      input: `Choose highlights as JSON from these commits:\n${input}`,
    }),
    signal: AbortSignal.timeout(90_000),
  })
  if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`)
  const data = await res.json()
  const text = (data.output ?? [])
    .flatMap(item => item.content ?? [])
    .filter(part => part.type === 'output_text' && part.text)
    .map(part => part.text)
    .join('')
  return parseHighlightsJson(text)
}

async function summarizeWithGemini(input, instructions) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null
  const model = process.env.SYNTAX_RELEASE_MODEL || 'gemini-2.5-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instructions }] },
      generationConfig: { responseMimeType: 'application/json' },
      contents: [{ parts: [{ text: `Choose highlights as JSON from these commits:\n${input}` }] }],
    }),
    signal: AbortSignal.timeout(90_000),
  })
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`)
  const data = await res.json()
  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? ''
  return parseHighlightsJson(text)
}

async function summarizeWithGitHubModels(input, instructions) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN
  if (!token) return null
  const model = process.env.SYNTAX_RELEASE_MODEL || 'openai/gpt-4.1-mini'
  const res = await fetch('https://models.github.ai/inference/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/vnd.github+json',
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: instructions },
        { role: 'user', content: `Choose highlights as JSON from these commits:\n${input}` },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  })
  if (!res.ok) throw new Error(`GitHub Models HTTP ${res.status}`)
  const data = await res.json()
  const text = data?.choices?.[0]?.message?.content ?? ''
  return parseHighlightsJson(text)
}

export function summarizeDeterministically(commits, channel = 'stable') {
  const highlights = []
  const toHighlight = (type, rawScope, rawDetail, index) => {
    const defaultLabel =
      type === 'security' ? 'Security' : type === 'perf' ? 'Performance' : type === 'fix' ? 'Fix' : 'Update'
    const scope = (rawScope || defaultLabel)
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
    const cleanDetail = rawDetail
      .replace(/\s*\(#\d+\)\s*$/, '')
      .replace(/\u2014/g, ', ')
      .trim()
    const sentence = cleanDetail.charAt(0).toUpperCase() + cleanDetail.slice(1)
    return {
      label: scope,
      detail: sentence.endsWith('.') ? sentence : `${sentence}.`,
      commits: [index + 1],
    }
  }

  for (let i = 0; i < commits.length && highlights.length < 7; i++) {
    const m = /^(feat|security)(?:\(([^)]+)\))?!?:\s*(.+)$/i.exec(commits[i].subject)
    if (!m) continue
    highlights.push(toHighlight(m[1].toLowerCase(), m[2], m[3], i))
  }

  // On Beta (or a fix/perf-only release), include fixes and speedups so What's New explains what changed.
  if (channel === 'beta' || highlights.length === 0) {
    const cap = channel === 'beta' ? 5 : 7
    for (let i = 0; i < commits.length && highlights.length < cap; i++) {
      const m = /^(fix|perf)(?:\(([^)]+)\))?!?:\s*(.+)$/i.exec(commits[i].subject)
      if (!m) continue
      highlights.push(toHighlight(m[1].toLowerCase(), m[2], m[3], i))
    }
  }

  return highlights
}

function authorsForHighlight(commits, pullRequests, commitIds) {
  const logins = new Set()
  for (const id of commitIds) {
    const commit = commits[id - 1]
    if (!commit) continue
    const prNum = extractPrNumber(commit.subject)
    const author = prNum !== undefined ? pullRequests?.get(prNum)?.author : undefined
    if (author && author.__typename !== 'Bot' && author.login && !author.login.endsWith('[bot]')) {
      logins.add(`@${author.login}`)
    }
  }
  return [...logins]
}

export function formatReleaseSummary(commits, selected, pullRequests = new Map()) {
  const highlights = selected.slice(0, 7).filter(h =>
    h.commits.every(id => id >= 1 && id <= commits.length),
  )
  const covered = new Set(highlights.flatMap(h => h.commits))
  const bullets = highlights.map(({ label, detail, commits: ids }) => {
    const authors = authorsForHighlight(commits, pullRequests, ids)
    const credit = authors.length > 0 ? ` (${authors.join(', ')})` : ''
    return `- **${label.replace(/\.$/, '')}.** ${detail}${credit}`
  })

  const remaining = []
  commits.forEach(({ subject }, idx) => {
    if (covered.has(idx + 1)) return
    const match = /^(fix|perf|security|revert)(?:\([^)]*\))?!?:/i.exec(subject)
    if (match) {
      remaining.push(match[1].toLowerCase() === 'perf' ? 'perf' : 'fix')
    }
  })

  if (remaining.length === 0) return bullets.join('\n')

  const count = remaining.length
  const hasFix = remaining.includes('fix')
  const hasPerf = remaining.includes('perf')
  let kind = 'bug fixes and performance improvements'
  if (hasFix && !hasPerf) kind = count === 1 ? 'bug fix' : 'bug fixes'
  if (!hasFix && hasPerf) {
    kind = count === 1 ? 'performance improvement' : 'performance improvements'
  }

  return bullets.length
    ? `${bullets.join('\n')}\n\n### Plus ${count} more ${kind}.`
    : `**${count} ${kind}.**`
}

/** The names on GitHub of everybody whose pull request is in the release, without robots. */
export function makersOf(pullRequests, changelog = '') {
  const asked = [...pullRequests.values()].filter(({ author }) => author && author.__typename !== 'Bot').map(({ author }) => author.login)
  const listed = [...changelog.matchAll(/ by @([a-z\d-]+) in https:\/\/github\.com\//gi)].map(([, name]) => name)
  return [...new Set([...asked, ...listed].filter(name => name && !name.endsWith('[bot]')))]
}

/** Keeps the @ of a maker, and puts any other in backticks, where GitHub leaves it alone. */
export function quietMentions(text, makers) {
  const known = new Set(makers.map(name => name.toLowerCase()))
  return text.split(/(```[\s\S]*?```|`[^`\n]*`)/).map((piece, i) => i % 2 ? piece
    : piece.replace(/(?<![\w/@.])@([a-z\d][\w-]*(?:\[bot\])?(?:\/[\w.-]*\w)?)/gi, (said, name) => (known.has(name.toLowerCase()) ? said : `\`${said}\``))).join('')
}

/** What somebody wrote about a version, as GitHub shows it. */
export function tellWritten({ name, intro, changes, fixes = [], by = [] }) {
  const madeBy = (names = by) => (names.length ? ` (${names.map(name => `@${name}`).join(', ')})` : '')
  return [
    `## ${name}`,
    intro,
    changes.map(point => `- **${point.title}${point.text ? '.' : ''}**${point.text ? ` ${point.text}` : ''}${madeBy(point.by)}`).join('\n'),
    fixes.length > 0 && `### Small Fixes\n\n${fixes.map(fix => `- ${fix}${madeBy()}`).join('\n')}`,
  ].filter(Boolean).join('\n\n')
}

function buildReleaseHeader(version, changes, contributors) {
  const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`
  return `**v${version.replace(/^v/, '')}** · ${plural(changes, 'change')} from ${plural(contributors, 'contributor')}`
}

function assembleReleaseNotes(told, fullChangelog) {
  const parts = told.filter(Boolean)
  if (fullChangelog.trim()) {
    parts.push(`<details>\n<summary>Full changelog</summary>\n\n${fullChangelog.trim()}\n\n</details>`)
  }
  return `${parts.join('\n\n')}\n`
}

async function generateHighlights(commits, input, channel = 'stable') {
  if (!input.trim()) return []
  const instructions = instructionsForChannel(channel)
  const providers = [
    ['OpenAI', summarizeWithOpenAI],
    ['Gemini', summarizeWithGemini],
    ['GitHub Models', summarizeWithGitHubModels],
  ]
  for (const [name, fn] of providers) {
    try {
      const result = await fn(input, instructions)
      if (result !== null) {
        console.log(`[release-notes] Summarized ${commits.length} commits via ${name} (${result.length} highlights).`)
        return result
      }
    } catch (err) {
      console.warn(`[release-notes] ${name} unavailable (${err.message}); trying next provider.`)
    }
  }
  console.log('[release-notes] Using deterministic conventional-commit summary fallback.')
  return summarizeDeterministically(commits, channel)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const repository = args.repository || ''
  const channel = args.channel === 'alpha' || args.channel === 'beta' ? 'beta' : 'stable'
  const tag = args.tag || 'v0.0.0'
  const ref = args.ref || 'HEAD'
  const previousTag = args['previous-tag'] || ''
  const version = args.version || tag.replace(/^v/, '')
  const output = args.output || ''
  const dryRun = args['dry-run'] === 'true'

  const commits = readCommits(previousTag, ref)
  if (commits.length === 0) {
    console.warn(`[release-notes] Empty commit range (${previousTag || 'root'}..${ref}).`)
    process.exit(0)
  }

  const prNumbers = [...new Set(commits.map(c => extractPrNumber(c.subject)).filter(Boolean))]
  const pullRequests = readPullRequests(repository, prNumbers)
  const fullChangelog = readFullChangelog({ repository, tag, ref, previousTag, commits, pullRequests })

  const written = readUpdates().find(update => update.version === tag)
  let told
  if (written) {
    console.log(`[release-notes] ${tag} is told in the words of What's New: ${written.name}.`)
    told = [tellWritten(written)]
  } else {
    const selected = await generateHighlights(commits, buildSummaryInput(commits, pullRequests), channel)
    told = [buildReleaseHeader(version, commits.length, countContributors(commits, pullRequests)), formatReleaseSummary(commits, selected, pullRequests)]
  }
  const makers = makersOf(pullRequests, fullChangelog)
  const body = quietMentions(assembleReleaseNotes(told, fullChangelog), makers.length ? makers : written?.by ?? [])

  if (dryRun || !output) {
    process.stdout.write(body)
    return
  }

  writeFileSync(`${output}.tmp`, body, 'utf8')
  renameSync(`${output}.tmp`, output)
  console.log(`[release-notes] Wrote release notes to ${output}.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => {
    console.error('[release-notes] Fatal error:', err)
    process.exit(1)
  })
}
