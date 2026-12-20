// Clickable prototype of the Syntax MCP course card inside a pretend AI chat.
// Runs the exact same SyntaxCourseAppCore component that plugs into @modelcontextprotocol/ext-apps,
// driven by devMock.ts (adapted from excalidraw-mcp, MIT).
import { useEffect, useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import type { AiName } from '../contract'
import { aiChoice } from '../ai'
import { SyntaxCourseAppCore, clearWordEdits } from './AiWindow'
import { createMockCourseApp, type DemoScenario, type DemoSpeed } from './devMock'
import { PROTOTYPE_COURSE_ID } from './prototypeCourse'

const SCENARIOS: readonly { id: DemoScenario; label: string }[] = [
  { id: 'live', label: 'Live Build' },
  { id: 'ready', label: 'Ready' },
  { id: 'stopped', label: 'Stopped Partway' },
  { id: 'problem', label: 'Check Failed' },
  { id: 'disconnected', label: 'Disconnected' },
  { id: 'offline', label: 'No Connection' },
]

const SPEEDS: readonly { id: DemoSpeed; label: string }[] = [
  { id: 'slow', label: 'Slow' },
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Fast' },
]

const AIS: readonly { id: AiName; label: string }[] = [
  { id: 'claude', label: 'Claude' },
  { id: 'chatgpt', label: 'ChatGPT' },
  { id: 'gemini', label: 'Gemini' },
]

export interface AiWindowDevPageProps {
  initialScenario?: DemoScenario
  initialTheme?: 'light' | 'dark'
  onChangeTheme?: (theme: 'light' | 'dark') => void
}

export function AiWindowDevPage({ initialScenario = 'live', initialTheme, onChangeTheme }: AiWindowDevPageProps) {
  const [scenario, setScenario] = useState<DemoScenario>(initialScenario)
  const [speed, setSpeed] = useState<DemoSpeed>('normal')
  const [ai, setAi] = useState<AiName>('claude')
  const [theme, setTheme] = useState<'light' | 'dark'>(
    () =>
      initialTheme ??
      (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
  )

  const mock = useMemo(() => createMockCourseApp(), [])

  useEffect(() => {
    // Allow SyntaxCourseAppCore's effect to attach MCP handlers before emitting the first stream.
    const frame = requestAnimationFrame(() => {
      mock.jumpTo(initialScenario, 'claude')
    })
    return () => {
      cancelAnimationFrame(frame)
      mock.dispose()
    }
  }, [mock, initialScenario])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    mock.setHostTheme(theme)
    onChangeTheme?.(theme)
  }, [theme, mock, onChangeTheme])

  const handleStartOver = () => {
    clearWordEdits(PROTOTYPE_COURSE_ID)
    setScenario('live')
    mock.startLiveBuild(speed, ai)
  }

  const handleScenario = (next: DemoScenario) => {
    setScenario(next)
    mock.jumpTo(next, ai)
  }

  const handleSpeed = (next: DemoSpeed) => {
    setSpeed(next)
    mock.setSpeed(next)
  }

  const handleAi = (next: AiName) => {
    setAi(next)
    mock.jumpTo(scenario, next)
  }

  const activeAi = aiChoice(ai)

  return (
    <div className="sx-aiw-proto" data-testid="ai-window-prototype">
      {/* Unobtrusive controls outside the pretend chat */}
      <aside className="sx-aiw-proto-controls" aria-label="Prototype Controls">
        <div className="sx-aiw-proto-top">
          <p className="sx-aiw-proto-note">
            A pretend chat with a pretend AI. Everything inside the card uses Syntax&apos;s real lesson pages.
          </p>
          <div className="sx-aiw-proto-row">
            <button type="button" className="sx-aiw-pill is-active" onClick={handleStartOver} data-testid="proto-start-over">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <RotateCcw size={12} aria-hidden="true" />
                Start Over
              </span>
            </button>
            <div className="sx-aiw-proto-group" role="group" aria-label="Build Speed">
              {SPEEDS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`sx-aiw-pill${speed === item.id ? ' is-active' : ''}`}
                  onClick={() => handleSpeed(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="sx-aiw-proto-group" role="group" aria-label="Theme">
              {(['light', 'dark'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  className={`sx-aiw-pill${theme === mode ? ' is-active' : ''}`}
                  onClick={() => setTheme(mode)}
                  data-testid={`proto-theme-${mode}`}
                >
                  {mode === 'light' ? 'Light' : 'Dark'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sx-aiw-proto-row">
          <div className="sx-aiw-proto-group" role="group" aria-label="Jump to State">
            {SCENARIOS.map(item => (
              <button
                key={item.id}
                type="button"
                className={`sx-aiw-pill${scenario === item.id ? ' is-active' : ''}`}
                onClick={() => handleScenario(item.id)}
                data-testid={`proto-state-${item.id}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="sx-aiw-proto-group" role="group" aria-label="AI Provider">
            {AIS.map(item => (
              <button
                key={item.id}
                type="button"
                className={`sx-aiw-pill${ai === item.id ? ' is-active' : ''}`}
                onClick={() => handleAi(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* The pretend chat */}
      <div className="sx-aiw-chat">
        <div className="sx-aiw-bubble is-you">
          Make me a short course on the slope of a line, with an interactive graph and a few practice questions.
        </div>
        <div className="sx-aiw-bubble is-ai">
          <span className="sx-aiw-chat-avatar" aria-hidden="true">
            <img src={activeAi.mark} alt="" />
          </span>
          <span>Building Slope of a Line in Syntax. You can click and try any page while I work.</span>
        </div>

        <SyntaxCourseAppCore
          app={mock.app}
          onConfirmPublish={() => mock.publishNow()}
          onResume={() => handleScenario('live')}
        />
      </div>
    </div>
  )
}
