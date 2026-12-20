// TRIAL ONLY (trial/skybridge-card, never merged): the card's entry on Skybridge's web hooks instead of
// ext-apps' App directly. Same SyntaxCourseAppCore underneath, so the bundle difference is Skybridge alone.
import { useEffect, useMemo, useRef } from 'react'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { getAdaptor, mountView, useDisplayMode, useHostContext, useToolInfo } from 'skybridge/web'
import '@fontsource-variable/plus-jakarta-sans'
import '../../core/theme/tokens.css'
import { SyntaxCourseAppCore } from './AiWindow'
import type { McpAppBridge, ToolResultPayload } from './mcpBridge'

function SkybridgeCard() {
  const tool = useToolInfo()
  const theme = useHostContext('theme')
  const [mode, setMode] = useDisplayMode()
  const adaptor = getAdaptor()

  // Skybridge gives one `input` for both partial and final input, so the card cannot tell them apart.
  const bridge = useMemo<McpAppBridge>(() => ({
    ontoolinputpartial: null,
    ontoolinput: null,
    ontoolresult: null,
    onhostcontextchanged: null,
    onteardown: null,
    onerror: null,
    requestDisplayMode: ({ mode }) => setMode(mode) as Promise<{ mode: 'inline' | 'fullscreen' }>,
    callServerTool: ({ name, arguments: args }) => adaptor.callTool(name, args) as Promise<ToolResultPayload>,
    getHostContext: () => ({ theme, displayMode: mode as 'inline' | 'fullscreen' }),
    openLink: async ({ url }) => adaptor.openExternal(url),
    updateModelContext: async ({ content }) => { await adaptor.updateModelContext({ content } as never) },
  }), [adaptor, mode, setMode, theme])

  const seen = useRef<unknown>(null)
  useEffect(() => {
    if (tool.input && tool.input !== seen.current) {
      seen.current = tool.input
      void bridge.ontoolinput?.({ arguments: tool.input })
    }
  }, [bridge, tool.input])
  useEffect(() => {
    if (tool.isSuccess) {
      bridge.ontoolresult?.({
        structuredContent: tool.output ?? undefined,
        _meta: tool.responseMetadata ?? undefined,
      })
    }
  }, [bridge, tool.isSuccess, tool.output, tool.responseMetadata])
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme
  }, [theme])

  return <SyntaxCourseAppCore app={bridge} />
}

mountView(
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="user">
      <SkybridgeCard />
    </MotionConfig>
  </LazyMotion>,
)
