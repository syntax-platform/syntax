import { UNSENT_WORK } from './saved'

export function isSyntaxKey(key: string): boolean {
  return (key.startsWith('syntax.') && !key.startsWith(UNSENT_WORK)) || key.startsWith('syntax-flow-added:')
}

export function readBackupKeys(): Record<string, string> {
  const data: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key || !isSyntaxKey(key)) continue
    const value = localStorage.getItem(key)
    if (value !== null) data[key] = value
  }
  return data
}
