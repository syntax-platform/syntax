// Real MCP App entry point built into a single HTML file (dist/mcp-app/course-window-1.html)
// and served by server/src/mcp.ts as ui://syntax/course-window-1.html (text/html;profile=mcp-app).
import { useEffect, useState } from 'react'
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
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void mcpApp.connect().then(() => {
      const ctx = mcpApp.getHostContext()
      if (ctx?.theme) document.documentElement.dataset.theme = ctx.theme
      setReady(true)
    })
  }, [])

  if (!ready) {
    return (
      <div className="sx-paper-boot" role="status" aria-live="polite">
        Connecting to Syntax...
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
