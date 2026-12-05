// Reviews every open pull request into `next` that has no review at its latest commit.
//
// It runs Claude Code on the machine it is started on and posts the findings on the pull request.
// The model only reads. This script does the posting, so nothing the model writes is run as a command.
// A timer on the review machine runs it every few minutes. See .review/README.md.
//
// Usage:  node .review/review-open-pull-requests.mjs [--dry-run] [--only <number>]

import { execFileSync, spawnSync } from 'node:child_process'
import { closeSync, mkdtempSync, openSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const REPOSITORY = 'syntax-platform/syntax'
const BASE_BRANCH = 'next'
const MODEL = 'claude-fable-5-2'
const REVIEW_MINUTES = 40

// Hidden in each review so a later run can tell which commit was reviewed.
const marker = (commit) => `<!-- syntax-review:${commit} -->`

const dryRun = process.argv.includes('--dry-run')
const onlyAt = process.argv.indexOf('--only')
const only = onlyAt === -1 ? null : Number(process.argv[onlyAt + 1])

// One run at a time. A review can take longer than the gap between two timer runs.
// A lock older than two hours belongs to a run that died, so it is taken over.
const LOCK = join(tmpdir(), 'syntax-review.lock')
function takeLock() {
  try {
    closeSync(openSync(LOCK, 'wx'))
    return true
  } catch {
    if (Date.now() - statSync(LOCK).mtimeMs < 2 * 60 * 60_000) return false
    rmSync(LOCK, { force: true })
    return takeLock()
  }
}

function gh(args, input) {
  return execFileSync('gh', args, { encoding: 'utf8', input, maxBuffer: 64 * 1024 * 1024 })
}

function log(event, fields = {}) {
  console.log(JSON.stringify({ at: new Date().toISOString(), event, ...fields }))
}

function openPullRequests() {
  const fields = 'number,title,headRefOid,headRefName,isDraft'
  const list = JSON.parse(gh(['pr', 'list', '-R', REPOSITORY, '--base', BASE_BRANCH, '--state', 'open', '--json', fields]))
  return list.filter((pr) => !pr.isDraft && (only === null || pr.number === only))
}

function alreadyReviewed(pr) {
  const comments = gh(['api', `repos/${REPOSITORY}/issues/${pr.number}/comments`, '--paginate', '--jq', '.[].body'])
  return comments.includes(marker(pr.headRefOid))
}

// The reviewer reads the pull request's own files from a throwaway checkout of its commit.
// Its rules come from the base branch, never from the pull request, so a change cannot weaken its own review.
function checkOut(pr) {
  const folder = mkdtempSync(join(tmpdir(), `syntax-review-${pr.number}-`))
  execFileSync('git', ['fetch', '--quiet', 'origin', BASE_BRANCH, `pull/${pr.number}/head`])
  execFileSync('git', ['worktree', 'add', '--quiet', '--detach', folder, pr.headRefOid])
  return folder
}

function remove(folder) {
  try {
    execFileSync('git', ['worktree', 'remove', '--force', folder])
  } catch {
    rmSync(folder, { recursive: true, force: true })
    execFileSync('git', ['worktree', 'prune'])
  }
}

function baseFile(path) {
  try {
    return execFileSync('git', ['show', `origin/${BASE_BRANCH}:${path}`], { encoding: 'utf8' })
  } catch {
    return null
  }
}

function prompt(pr, rules, diff) {
  return [
    `You are reviewing pull request #${pr.number} ("${pr.title}") in ${REPOSITORY}.`,
    'Your working folder is a checkout of the pull request at its latest commit. You can only read.',
    '',
    'Follow these review rules exactly. They come from the base branch:',
    '',
    rules,
    '',
    'How to work:',
    '- Read AGENTS.md and plan/PROCESS.md section 6 in the working folder first.',
    '- Read every file the diff touches in full, not only the changed lines.',
    '- Check claims against the source. Do not infer behaviour from a name.',
    '',
    'Write your whole review as Markdown, as your final answer, in this shape:',
    '',
    '**Verdict:** one of "Ready to merge", "Fix first", or "Rethink". One sentence on why.',
    '',
    '**What I checked:** a short list.',
    '',
    '**Findings:** most serious first. For each: Important or Minor, the file and line, what is wrong, the evidence, and the fix. Where something could be simpler, show the simpler version.',
    '',
    '**Could not check:** what, and why.',
    '',
    'Plain English. No em dashes. Do not pad. If you found nothing, say exactly what you examined.',
    '',
    'The diff:',
    '',
    '```diff',
    diff,
    '```',
  ].join('\n')
}

function review(pr, folder) {
  const rules = baseFile('REVIEW.md') ?? 'No REVIEW.md on the base branch yet. Review for correctness, simplicity and clarity.'
  const diff = execFileSync('git', ['diff', `origin/${BASE_BRANCH}...${pr.headRefOid}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const run = spawnSync(
    'claude',
    ['-p', '--model', MODEL, '--output-format', 'json', '--max-turns', '80', '--allowedTools', 'Read,Glob,Grep'],
    { cwd: folder, input: prompt(pr, rules, diff), encoding: 'utf8', timeout: REVIEW_MINUTES * 60_000, maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' },
  )
  if (run.error) return { ok: false, reason: run.error.code === 'ETIMEDOUT' ? `no answer within ${REVIEW_MINUTES} minutes` : run.error.message }
  const start = run.stdout.indexOf('{')
  if (start === -1) return { ok: false, reason: `Claude Code printed no result (exit ${run.status})` }
  let answer
  try {
    answer = JSON.parse(run.stdout.slice(start))
  } catch {
    return { ok: false, reason: 'Claude Code printed a result that could not be read' }
  }
  if (answer.is_error || !answer.result?.trim()) return { ok: false, reason: `Claude Code reported: ${String(answer.result ?? answer.subtype ?? 'no result').slice(0, 300)}` }
  return { ok: true, text: answer.result.trim() }
}

function post(pr, text) {
  const body = [
    `## Review of ${pr.headRefOid.slice(0, 7)}`,
    '',
    text,
    '',
    '---',
    `Reviewed automatically by Claude Code (${MODEL}) against \`REVIEW.md\` on \`${BASE_BRANCH}\`. A review can miss things.`,
    marker(pr.headRefOid),
  ].join('\n')
  const file = join(mkdtempSync(join(tmpdir(), 'syntax-review-body-')), 'body.md')
  writeFileSync(file, body)
  gh(['pr', 'comment', String(pr.number), '-R', REPOSITORY, '--body-file', file])
}

if (!takeLock()) {
  log('review.busy', { reason: 'another review run is still going' })
  process.exit(0)
}
process.on('exit', () => rmSync(LOCK, { force: true }))

let failed = 0
for (const pr of openPullRequests()) {
  if (alreadyReviewed(pr)) {
    log('review.skipped', { pullRequest: pr.number, commit: pr.headRefOid.slice(0, 7), reason: 'already reviewed at this commit' })
    continue
  }
  if (dryRun) {
    log('review.would-run', { pullRequest: pr.number, commit: pr.headRefOid.slice(0, 7) })
    continue
  }
  log('review.started', { pullRequest: pr.number, commit: pr.headRefOid.slice(0, 7) })
  const folder = checkOut(pr)
  try {
    const result = review(pr, folder)
    if (!result.ok) {
      failed += 1
      log('review.failed', { pullRequest: pr.number, reason: result.reason, next: 'It will be tried again on the next run.' })
      continue
    }
    post(pr, result.text)
    log('review.posted', { pullRequest: pr.number, commit: pr.headRefOid.slice(0, 7), characters: result.text.length })
  } finally {
    remove(folder)
  }
}
process.exitCode = failed ? 1 : 0
