import type { ReactNode } from 'react'

/** Nothing used the query cache that was here. This goes too once SiteApp.tsx no longer wraps the app in it. */
export const SyntaxQueryProvider = ({ children }: { children: ReactNode }) => children
