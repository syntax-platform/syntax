// What is asked of GitHub, through its own `gh`, which a workflow has too: there its key is the workflow's own.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { appRelease } from '../release.mjs'
import { writeOffSite } from '../app-site.mjs'

const REPO = 'syntax-platform/syntax'
const DAILY = `repos/${REPO}/actions/workflows/daily-beta.yml`
const run = promisify(execFile)
const gh = async (...args) => (await run('gh', args).catch(error => { throw new Error(`GitHub said: ${error.stderr?.trim().split('\n').at(-1) || error.message}`) })).stdout.trim()
const inWorkflow = process.env.GITHUB_ACTIONS === 'true'

export const github = {
  /** Whether Stable is open: the owner's own switch, which a workflow is handed and a terminal asks for. */
  async stableIsOpen() {
    if (inWorkflow) return process.env.STABLE_OPEN === 'true'
    return JSON.parse(await gh('api', `repos/${REPO}/actions/variables?per_page=100`)).variables.some(({ name, value }) => name === 'STABLE_OPEN' && value === 'true')
  },
  daily: async () => (await gh('api', DAILY, '--jq', '.state')) === 'active',
  setDaily: on => gh('api', '--method', 'PUT', `${DAILY}/${on ? 'enable' : 'disable'}`),
  /** Cloudflare's key is in the workflow only, so from anywhere else this asks the workflow to do it. */
  async setAppSite(state) {
    if (!inWorkflow) return gh('workflow', 'run', 'running.yml', '--repo', REPO, '--ref', 'main', '-f', `what=app ${state}`, '-f', 'go=true')
    const release = await appRelease(state)
    if (state === 'beta') writeOffSite('site')
    else {
      await gh('release', 'download', release, '--repo', REPO, '--pattern', 'syntax-site-*.tar.gz', '--output', 'site.tar.gz')
      await run('sh', ['-c', 'mkdir unpacked && tar -xzf site.tar.gz -C unpacked && mv unpacked/app site'])
    }
    await run('npx', ['--yes', 'wrangler@4', 'pages', 'deploy', 'site', '--project-name=syntax-app', '--branch=main'])
  },
}
