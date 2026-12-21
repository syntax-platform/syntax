// Real MCP App entry point built into a single HTML file (dist/mcp-app/course-window-1.html)
// and served by server/src/mcp.ts as ui://syntax/course-window-1.html (text/html;profile=mcp-app).
import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { App } from '@modelcontextprotocol/ext-apps'
import '@fontsource-variable/plus-jakarta-sans'
import '../../core/theme/tokens.css'
import { SyntaxCourseAppCore } from './AiWindow'
import type { McpAppBridge } from './mcpBridge'

const mcpApp = new App(
  { name: 'Syntax Course', version: '1.0.0' },
  { availableDisplayModes: ['inline', 'fullscreen'] },
  { autoResize: true },
)

function LiveMcpApp() {
  const [connectError, setConnectError] = useState<string | null>(null)

  const connect = useCallback(() => {
    setConnectError(null)
    void mcpApp
      .connect()
      .then(() => {
        const ctx = mcpApp.getHostContext()
        if (!ctx) return
        if (ctx.theme) {
          document.documentElement.dataset.theme = ctx.theme
          document.documentElement.style.colorScheme = ctx.theme
        }
        mcpApp.onhostcontextchanged?.(ctx as Parameters<NonNullable<typeof mcpApp.onhostcontextchanged>>[0])
      })
      .catch(err => {
        setConnectError(err instanceof Error ? err.message : 'Could not connect to the host.')
      })
  }, [])

  // React runs child useEffects (SyntaxCourseAppCore attaching ontoolinput/ontoolresult)
  // BEFORE parent useEffects, so calling connect() here never drops the initial tool payload.
  useEffect(() => {
    connect()
  }, [connect])

  if (connectError) {
    return (
      <div className="sx-paper-boot" role="alert">
        <p>Could not connect to Syntax ({connectError}).</p>
        <button type="button" className="sx-paper-card-btn is-primary" onClick={connect}>
          Try Again
        </button>
      </div>
    )
  }

  return <SyntaxCourseAppCore app={mcpApp as unknown as McpAppBridge} />
}

createRoot(document.getElementById('root')!).render(
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="user">
      <LiveMcpApp />
    </MotionConfig>
  </LazyMotion>,
)
