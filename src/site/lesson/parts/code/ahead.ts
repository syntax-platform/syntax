// Starts a language and its editor while the learner is still on the page before, so that none of it is waited for.
import type { PageDoc } from '@syntax-platform/course'
import type { WorkspaceInput } from '@syntax-platform/course/parts/workspace/declaration'
import type { WriteCodeInput } from '@syntax-platform/course/parts/write-code/declaration'
import { fetchWorkspace } from './workspace/Workspace'
import { fetchCodeTools } from './WriteCode'

/** `open`: the lesson the learner is in. `later`: one they may open next, for which nothing large is started. */
export function fetchCode({ open = [], later = [] }: { open?: readonly PageDoc[]; later?: readonly PageDoc[] }): void {
  const of = <Input>(kind: string, pages: readonly PageDoc[]) => pages.filter(page => page.kind === kind).map(page => page.input as unknown as Input)
  new Set(of<WriteCodeInput>('write-code', [...open, ...later]).map(({ language }) => language)).forEach(fetchCodeTools)
  of<WorkspaceInput>('workspace', open).forEach(task => fetchWorkspace(task))
  of<WorkspaceInput>('workspace', later).forEach(task => fetchWorkspace(task, false))
}
