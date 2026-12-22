/** The short commit of this build, or '' when it is not known. */
export function getBuildCommit(): string {
  const commit = (import.meta.env?.VITE_SYNTAX_COMMIT ?? '').trim()
  return commit === 'unknown' ? '' : commit
}
