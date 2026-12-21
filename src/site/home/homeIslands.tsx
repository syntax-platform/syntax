import { createContext, useContext, type ReactNode } from 'react'
import { add, defineMod, isModRegistered, registerMod } from '../slots/registry'

export interface HomeCoreIslandsRenderers {
  renderWelcome: () => ReactNode
  renderLead: () => ReactNode
  renderCourseRows: () => ReactNode
  renderActivity: () => ReactNode
}

export const HomeCoreIslandsContext = createContext<HomeCoreIslandsRenderers | null>(null)

function WelcomeIsland() {
  const ctx = useContext(HomeCoreIslandsContext)
  return ctx ? <>{ctx.renderWelcome()}</> : null
}

function LeadIsland() {
  const ctx = useContext(HomeCoreIslandsContext)
  return ctx ? <>{ctx.renderLead()}</> : null
}

function CourseRowsIsland() {
  const ctx = useContext(HomeCoreIslandsContext)
  return ctx ? <>{ctx.renderCourseRows()}</> : null
}

function ActivityIsland() {
  const ctx = useContext(HomeCoreIslandsContext)
  return ctx ? <>{ctx.renderActivity()}</> : null
}

export const CORE_HOME_MOD_ID = 'core.home'

export const coreHomeIslandsMod = defineMod({
  id: CORE_HOME_MOD_ID,
  name: 'Syntax Home',
  version: '0.1.0',
  core: true,
  contributions: [
    add('home.islands@1', WelcomeIsland, { order: 10 }),
    add('home.islands@1', LeadIsland, { order: 20 }),
    add('home.islands@1', CourseRowsIsland, { order: 30 }),
    add('home.islands@1', ActivityIsland, { order: 40 }),
  ],
})

export function ensureCoreHomeIslands(): void {
  if (!isModRegistered(CORE_HOME_MOD_ID)) {
    registerMod(coreHomeIslandsMod)
  }
}

ensureCoreHomeIslands()
