import { execSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(siteRoot, '..')
const contentDir = resolve(siteRoot, 'content/docs')

function resolveCommitSha() {
  const fromEnv = process.env.SYNTAX_DOCS_COMMIT?.trim()
  if (fromEnv && /^[0-9a-f]{40}$/i.test(fromEnv)) return fromEnv.toLowerCase()
  try {
    return execSync('git rev-parse HEAD', { cwd: repoRoot, encoding: 'utf8' }).trim()
  } catch {
    return 'main'
  }
}

const commitSha = resolveCommitSha()
const shortSha = commitSha === 'main' ? 'main' : commitSha.slice(0, 8)
const releaseTag = process.env.SYNTAX_DOCS_RELEASE_TAG?.trim() || `dev-${shortSha}`
const sourceBase = `https://github.com/syntax-platform/syntax/blob/${commitSha}`
const basePath = process.env.SYNTAX_DOCS_BASE_PATH || ''
const storybookUrl = process.env.SYNTAX_STORYBOOK_URL?.trim() || 'https://syntax-platform.github.io/syntax-sdks/'

function stripLeadingH1(markdown) {
  return markdown.replace(/^\uFEFF?# [^\r\n]+\r?\n+/, '')
}

function rewriteCanonicalLinks(markdown) {
  return markdown
    .replaceAll('](BUILD-A-COURSE.md)', '](/build-a-course/)')
    .replaceAll('](BUILD-A-TOOL.md)', '](/build-a-tool/)')
    .replaceAll('](NATIVE-AUTHORING.md)', '](/native-authoring/)')
    .replace('[Interactive course example](https://syntax-platform.github.io/syntax-dev/storybook/?path=/story/examples-starter-course-lesson--interactive-course)',
      `[Legacy course example source](${sourceBase}/app/src/ui/sdk/stories/CourseExample.stories.tsx)`)
    .replace('[Interactive tool example](https://syntax-platform.github.io/syntax-dev/storybook/?path=/story/examples-standalone-tool--quick-notes-tool)',
      `[Legacy tool example source](${sourceBase}/app/src/ui/sdk/stories/ToolExample.stories.tsx)`)
    .replace(/\]\(MASTER-PLAN\.md(#[^)]+)?\)/g, (_match, fragment = '') =>
      `](${sourceBase}/docs/extensions/MASTER-PLAN.md${fragment})`)
    .replace(/\]\(\.\.\/\.\.\/([^)]+)\)/g, (_match, relPath) => `](${sourceBase}/${relPath})`)
}

async function main() {
  await mkdir(contentDir, { recursive: true })
  await mkdir(resolve(siteRoot, 'src/lib'), { recursive: true })

  await writeFile(
    resolve(siteRoot, 'src/lib/buildMeta.ts'),
    `export const DOCS_BUILD_META = {
  commitSha: ${JSON.stringify(commitSha)},
  shortSha: ${JSON.stringify(shortSha)},
  releaseTag: ${JSON.stringify(releaseTag)},
  sourceBase: ${JSON.stringify(sourceBase)},
  storybookUrl: ${JSON.stringify(storybookUrl)},
  basePath: ${JSON.stringify(basePath)},
} as const
`,
  )

  const [courseMd, toolMd, authoringMd] = await Promise.all([
    readFile(resolve(repoRoot, 'docs/extensions/BUILD-A-COURSE.md'), 'utf8'),
    readFile(resolve(repoRoot, 'docs/extensions/BUILD-A-TOOL.md'), 'utf8'),
    readFile(resolve(repoRoot, 'docs/extensions/NATIVE-AUTHORING.md'), 'utf8'),
  ])

  await writeFile(
    resolve(contentDir, 'meta.json'),
    JSON.stringify({
      title: 'Syntax Docs',
      pages: ['index', 'authoring', 'reference', 'storybook', '---Native v2---', 'build-a-course', 'build-a-tool', 'native-authoring'],
    }, null, 2) + '\n',
  )

  await writeFile(
    resolve(contentDir, 'index.mdx'),
    `---
title: Build with Syntax
description: Develop and install courses and tools as .syntax packages.
icon: BookOpen
---

Syntax loads courses and tools from \`.syntax\` archives. Use Vite and React to build a classroom lesson with animated graphs or a tool with its own screen and commands.

- [Author a mod](/authoring/) to scaffold, test, and pack a project.
- [Read the runtime reference](/reference/) for storage, asset loading, and lifecycle hooks.
- [Explore the component stories](/storybook/) for the coordinate graph, walkthrough player, and drawing workspace.

Native v2 packages use the [previous authoring workflow](/native-authoring/).
`,
  )

  for (const [folder, title, icon, file] of [
    ['authoring', 'Author a .syntax mod', 'Pencil', 'V3-AUTHORING.md'],
    ['reference', 'Mod runtime v3', 'Layers', 'V3-RUNTIME.md'],
  ]) {
    const directory = resolve(contentDir, folder)
    const markdown = await readFile(resolve(repoRoot, 'docs/extensions', file), 'utf8')
    await mkdir(directory, { recursive: true })
    await writeFile(resolve(directory, 'meta.json'), JSON.stringify({ title, icon, pages: ['index'] }))
    await writeFile(resolve(directory, 'index.mdx'), `---\ntitle: "${title}"\nicon: ${icon}\n---\n\n${stripLeadingH1(markdown)}`)
  }

  await writeFile(
    resolve(contentDir, 'build-a-course.mdx'),
    `---
title: Build a Course
description: Go from a fresh checkout to a published native v2 course in Syntax Dev Library.
---

> Source commit: [\`${shortSha}\`](${sourceBase}/docs/extensions/BUILD-A-COURSE.md)

${rewriteCanonicalLinks(stripLeadingH1(courseMd))}
`,
  )

  await writeFile(
    resolve(contentDir, 'build-a-tool.mdx'),
    `---
title: Build a Tool
description: Build a standalone screen, command, optional course tool, or opt-in theme for Syntax Dev.
---

> Source commit: [\`${shortSha}\`](${sourceBase}/docs/extensions/BUILD-A-TOOL.md)

${rewriteCanonicalLinks(stripLeadingH1(toolMd))}
`,
  )

  await writeFile(
    resolve(contentDir, 'native-authoring.mdx'),
    `---
title: Native Runtime Reference
description: Local authoring, manifest checking, crash isolation, and direct install links.
---

> Source commit: [\`${shortSha}\`](${sourceBase}/docs/extensions/NATIVE-AUTHORING.md)

${rewriteCanonicalLinks(stripLeadingH1(authoringMd))}
`,
  )

  await writeFile(
    resolve(contentDir, 'storybook.mdx'),
    `---
title: Component stories
description: Try the components that power Analytic Geometry.
icon: FlaskConical
---

## Coordinate graph

Move point P with the pointer or arrow keys to see the perpendicular line move with it.

<StoryEmbed story="math-coordinate-graph--perpendicular-lines" title="Coordinate graph" />

## Manim walkthrough

Play the original Analytic Geometry clip and step through the chapters. The Summary view contains the written explanation.

<StoryEmbed story="learning-walkthrough--manim-walkthrough" title="Manim walkthrough" />

## Drawing workspace

Sketch alongside a lesson and resize the two panes.

<StoryEmbed story="drawing-workspace--alongside-a-lesson" title="Drawing workspace" />
`,
  )
}

await main()
