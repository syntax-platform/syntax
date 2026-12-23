// Who runs Syntax. An owner is named in the hosting settings (SYNTAX_ADMIN_USER_IDS) and nowhere else, so nothing a
// website, an AI or a database row says can make one. An owner makes admins in the portal, and that is a role in `users`.
import { isBanned, type Account } from '../users.ts'
import type { Power } from './contract.ts'

export interface Owners { readonly owners: readonly string[] }

export function powerOf(account: Pick<Account, 'id' | 'role' | 'bannedUntil'>, { owners }: Owners): Power | null {
  if (owners.includes(account.id)) return 'owner'
  return account.role === 'admin' && !isBanned(account) ? 'admin' : null
}
