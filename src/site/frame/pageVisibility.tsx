import { createContext, useContext, type ReactNode } from 'react'

const PageVisibilityContext = createContext<boolean>(true)

export function PageVisibilityProvider({
  visible,
  children,
}: {
  visible: boolean
  children: ReactNode
}) {
  return (
    <PageVisibilityContext.Provider value={visible}>
      {children}
    </PageVisibilityContext.Provider>
  )
}

export function usePageVisible(): boolean {
  return useContext(PageVisibilityContext)
}
