// Starts a language and its editor while the learner is still on the page before, so that none of it is waited for.
import type { PageDoc } from '@syntax-platform/course'
import type { WorkspaceInput } from '@syntax-platform/course/parts/workspace/declaration'
import type { WriteCodeInput } from '@syntax-platform/course/parts/write-code/declaration'
import { fetchWorkspace } from './workspace/Workspace'
import { fetchCodeTools } from './WriteCode'

/** `open`: the lesson the learner is in. `later`: one they may open next, for which nothing large is fetched. */
export function fetchCode({ open = [], later = [] }: { open?: readonly PageDoc[]; later?: readonly PageDoc[] }): void {
  const of = <Input extends { language: unknown }>(kind: string, pages = [...open, ...later]) => new Set(pages.filter(page => page.kind === kind).map(page => (page.input as unknown as Input).language as Input['language']))
  of<WriteCodeInput>('write-code').forEach(fetchCodeTools)
  const now = of<WorkspaceInput>('workspace', [...open])
  of<WorkspaceInput>('workspace').forEach(language => fetchWorkspace(language, now.has(language)))
}
