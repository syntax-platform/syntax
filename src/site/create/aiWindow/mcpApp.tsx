import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion'
import { App } from '@modelcontextprotocol/ext-apps'
import '@fontsource-variable/plus-jakarta-sans'
import '../../core/theme/tokens.css'
import { AiWindow, type AiWindowJob } from './AiWindow'
import { jobFromResult, type WindowResult } from './jobFromResult'

/*
 * The AI window as an MCP App (plan/blueprints/ai-window.md, section 3). The host hands each tool
 * result to this page; its structured content carries `show.window`, the whole job, and this page
 * only draws it. Publish and Open both open the course on Syntax through the host, because only a
 * person publishes, there, signed in.
 */

const app = new App({ name: 'Syntax AI window', version: '1.0.0' }, {}, { autoResize: true })

const WAITING: AiWindowJob = { courseName: 'Your Course', phase: 'making', pages: [], checks: [] }

function Bridge() {
  const [shown, setShown] = useState<WindowResult>({ job: WAITING })

  useEffect(() => {
    app.ontoolresult = params => {
      const next = jobFromResult(params.structuredContent)
      if (next) setShown(next)
    }
    app.onhostcontextchanged = params => {
      if (params.theme) document.documentElement.dataset.theme = params.theme
    }
    void app.connect().then(() => {
      const theme = app.getHostContext()?.theme
      if (theme) document.documentElement.dataset.theme = theme
    })
  }, [])

  const open = () => {
    if (shown.url) void app.openLink({ url: shown.url })
  }
  return <AiWindow job={shown.job} onPublish={open} onOpen={open} />
}

createRoot(document.getElementById('root')!).render(
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="user">
      <Bridge />
    </MotionConfig>
  </LazyMotion>,
)
