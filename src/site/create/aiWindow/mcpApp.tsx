// The chat card's page: one HTML file (dist/mcp-app), served by the MCP as an MCP App.
import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { App } from '@modelcontextprotocol/ext-apps'
import '@fontsource-variable/plus-jakarta-sans'
import '../../core/theme/tokens.css'
import { Key } from '../../ui/key'
import { CourseCard } from './CourseCard'
import { WhenBroken } from './WhenBroken'
import type { HostContext, McpAppBridge } from './mcpBridge'

const host = new App({ name: 'Syntax Course', version: '2.0.0' }, { availableDisplayModes: ['inline', 'fullscreen'] }, { autoResize: true })
const app = host as unknown as McpAppBridge

function follow(ctx: HostContext | undefined) {
  const root = document.documentElement
  if (ctx?.theme) {
    root.dataset.theme = ctx.theme
    root.style.colorScheme = ctx.theme
  }
}

function LiveCard() {
  const [failed, setFailed] = useState(false)
  const connect = useCallback(() => {
    setFailed(false)
    app.onhostcontextchanged = follow
    void host.connect().then(() => follow(app.getHostContext()), () => setFailed(true))
  }, [])
  // The card sets its listeners in an effect of its own, which React runs before this one, so nothing said is missed.
  useEffect(connect, [connect])
  return (
    <>
      {failed ? <p role="alert">The chat did not answer the course card. <Key size="small" width="words" onClick={connect}>Try Again</Key></p> : null}
      <WhenBroken
        then={error => app.sendLog?.({ level: 'error', logger: 'syntax-card', data: `The card could not be drawn: ${String(error)}` })}
        instead={<p role="alert">This card could not show the course. What was saved is in Syntax, under Create.</p>}
      >
        <CourseCard app={app} />
      </WhenBroken>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="user">
      <LiveCard />
    </MotionConfig>
  </LazyMotion>,
)
