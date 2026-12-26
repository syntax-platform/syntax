// Which files a lesson needs: Python itself, and each library with those it stands on.
/** What Python starts with, beside its libraries. */
export const PYTHON_ITSELF = ['pyodide.asm.wasm', 'pyodide.asm.mjs', 'pyodide.mjs', 'python_stdlib.zip', 'pyodide-lock.json']
export interface Lock { packages: Record<string, { file_name: string; depends: string[] }> }

export function pythonFiles({ packages }: Lock, libraries: readonly string[]): string[] {
  const all = new Set<string>()
  const add = (name: string) => {
    if (all.has(name)) return
    all.add(name)
    packages[name]!.depends.forEach(add)
  }
  libraries.forEach(add)
  return [...PYTHON_ITSELF, ...[...all].map(name => packages[name]!.file_name)]
}
