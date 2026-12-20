import * as NodeFS from 'node:fs'
import * as NodePath from 'node:path'

import { defineConfig } from 'blume'
import { buildAddresses } from '../../address'

// Adapted from T3 Code's docs config (MIT, see THIRD-PARTY-NOTICES.md). The pages are the repository's docs/ folder,
// built into dist/docs/ beside the website.
const DOCS_ROOT = NodePath.resolve(import.meta.dirname, '../../docs')
const { website, websiteBase, app } = buildAddresses(process.env)
const GITHUB = 'https://github.com/syntax-platform/syntax'

// The sidebar follows the "Pages" list in docs/index.md: a ### heading per group, a link per page.
function sidebarFromReadme() {
  const readme = NodeFS.readFileSync(NodePath.join(DOCS_ROOT, 'index.md'), 'utf8')
  const groups: { label: string; items: string[] }[] = []
  let inIndex = false
  for (const rawLine of readme.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (/^##\s+Pages$/i.test(line)) {
      inIndex = true
      continue
    }
    if (!inIndex) continue
    if (/^##\s/.test(line)) break
    const heading = /^###\s+(.+)$/.exec(line)
    if (heading?.[1]) {
      groups.push({ label: heading[1], items: [] })
      continue
    }
    const slug = /^-\s+\[[^\]]+\]\(\.\/([^)#]+)\.md/.exec(line)?.[1]
    if (slug) groups.at(-1)?.items.push(`/${slug}`)
  }
  return ['/', ...groups]
}

export default defineConfig({
  title: 'Syntax Docs',
  description: 'How to learn with Syntax, make a course, and run Syntax yourself.',
  logo: { text: 'Syntax', href: website },
  github: { owner: 'syntax-platform', repo: 'syntax', dir: 'docs' },
  theme: { accent: { light: '#1d55ee', dark: '#5c8bff' }, mode: 'system', toggle: true, fonts: { display: 'plus-jakarta-sans', body: 'plus-jakarta-sans' } },
  content: { root: DOCS_ROOT },
  navigation: {
    sidebar: sidebarFromReadme(),
    actions: [{ href: app, label: 'Start Learning' }],
    repo: false,
  },
  footer: {
    copyright: 'Syntax',
    links: [
      { label: 'Home', href: website },
      { label: 'Changelog', href: `${website}changelog/` },
      { label: 'GitHub', href: GITHUB },
    ],
  },
  ai: { openInChat: false },
  feedback: false,
  seo: { robots: false },
  deployment: { site: website.startsWith('http') ? new URL(website).origin : 'http://localhost', base: `${websiteBase}docs` },
})
