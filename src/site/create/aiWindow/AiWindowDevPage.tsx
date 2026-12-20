// The pretend chat at #/dev/ai-window. The card runs in a real frame, as it does in Claude, so it sees only the room a
// chat gives it: inline in a chat column, the side panel (320 to 720 wide) where full screen opens on a desk, and a whole
// phone screen with the chat's own bar over its foot (plan/design/create-together.md, "The chats it must live in").
// The frame is this same address marked `aiwFrame=1`; it runs the pretend AI (devMock.ts) and asks this page for room.
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ArrowUp, Monitor, RotateCcw, Smartphone, X } from 'lucide-react'
import { aiChoice } from '../ai'
import { SyntaxCourseAppCore, clearWordEdits } from './AiWindow'
import { createMockCourseApp, type DemoScenario, type DemoSpeed } from './devMock'
import type { DisplayMode } from './mcpBridge'
import { PROTOTYPE_COURSE_ID } from './prototypeCourse'

type AiId = 'claude' | 'chatgpt' | 'gemini'
type Device = 'desk' | 'phone'
type Theme = 'light' | 'dark'

const SCENARIOS: readonly { id: DemoScenario; label: string }[] = [
  { id: 'live', label: 'Live' },
  { id: 'ready', label: 'Ready' },
  { id: 'publish-prompt', label: 'Asked to Publish' },
  { id: 'stopped', label: 'Stopped' },
  { id: 'problem', label: 'Failed Check' },
  { id: 'disconnected', label: 'Disconnected' },
  { id: 'offline', label: 'Offline' },
]
const SPEEDS: readonly { id: DemoSpeed; label: string }[] = [
  { id: 'slow', label: '0.5x' },
  { id: 'normal', label: '1x' },
  { id: 'fast', label: '2x' },
]
const AIS: readonly AiId[] = ['claude', 'chatgpt', 'gemini']

/** Claude caps an inline card's height on a phone; this is an estimate, not a published number. */
const PHONE_INLINE_CAP = 600
const PANEL_MIN = 320
const PANEL_MAX = 720

/** What the page and its frame say to each other, marked `sx: 'aiw'`. Both are this site, so only messages from it are heard. */
type ToFrame =
  | { type: 'scenario'; scenario: DemoScenario; ai: AiId }
  | { type: 'start-over'; speed: DemoSpeed; ai: AiId }
  | { type: 'speed'; speed: DemoSpeed }
  | { type: 'theme'; theme: Theme }
  | { type: 'mode-set'; mode: DisplayMode }
type FromFrame =
  | { type: 'ready' }
  | { type: 'mode'; mode: DisplayMode }
  | { type: 'height'; height: number }
  | { type: 'say'; text: string }
  | { type: 'open'; url: string }

function heard<T>(event: MessageEvent): T | null {
  if (event.origin !== window.location.origin) return null
  const data = event.data as { sx?: unknown } | null
  return data && data.sx === 'aiw' ? (data as T) : null
}

/** The frame is marked before the `#`, where the app's own address tidying never reaches. */
function frameParams(): URLSearchParams {
  return new URLSearchParams(window.location.search)
}

export interface AiWindowDevPageProps {
  initialScenario?: DemoScenario
  initialTheme?: Theme
  onChangeTheme?: (theme: Theme) => void
}

export function AiWindowDevPage(props: AiWindowDevPageProps) {
  return frameParams().get('aiwFrame') === '1' ? <CardInFrame /> : <PretendChat {...props} />
}

/** Inside the frame: only the card and the pretend AI, sized by the frame like a card in a chat. */
function CardInFrame() {
  const [theme] = useState<Theme>(() => (frameParams().get('theme') === 'dark' ? 'dark' : 'light'))
  const toPage = (message: FromFrame) => window.parent.postMessage({ sx: 'aiw', ...message }, window.location.origin)

  const mock = useMemo(() => {
    const made = createMockCourseApp({
      onOpenLink: url => toPage({ type: 'open', url }),
      onSendMessage: text => toPage({ type: 'say', text }),
    })
    // A chat decides how much room the card gets. The card asks; the page makes the room; then the card is told.
    const setMode = made.app.requestDisplayMode.bind(made.app)
    let waiting: ((mode: DisplayMode) => void) | null = null
    made.app.requestDisplayMode = ({ mode }) =>
      new Promise(resolve => {
        waiting = given => void setMode({ mode: given }).then(resolve)
        toPage({ type: 'mode', mode })
      })
    return { ...made, setMode, given: (mode: DisplayMode) => (waiting ? (waiting(mode), (waiting = null)) : void setMode({ mode })) }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.aiwFrame = 'true'
    mock.setHostTheme(theme)
    let mode: DisplayMode = 'inline'
    const onMessage = (event: MessageEvent) => {
      const message = heard<ToFrame>(event)
      if (!message) return
      if (message.type === 'scenario') mock.jumpTo(message.scenario, aiChoice(message.ai).label)
      if (message.type === 'start-over') {
        clearWordEdits(PROTOTYPE_COURSE_ID)
        mock.setSpeed(message.speed)
        mock.startLiveBuild(message.speed, aiChoice(message.ai).label)
      }
      if (message.type === 'speed') mock.setSpeed(message.speed)
      if (message.type === 'theme') {
        root.dataset.theme = message.theme
        mock.setHostTheme(message.theme)
      }
      if (message.type === 'mode-set') {
        mode = message.mode
        // After the frame has its new size, so the card is told the room it really has.
        requestAnimationFrame(() => requestAnimationFrame(() => mock.given(message.mode)))
      }
    }
    // Dragging the side panel's edge changes the room; the card hears it as a chat would tell it.
    let frame = 0
    const onResize = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => void mock.setMode({ mode }))
    }
    const sendHeight = () => toPage({ type: 'height', height: Math.ceil(document.body.scrollHeight) })
    const watcher = new ResizeObserver(sendHeight)
    watcher.observe(document.body)
    window.addEventListener('message', onMessage)
    window.addEventListener('resize', onResize)
    toPage({ type: 'ready' })
    return () => {
      watcher.disconnect()
      window.removeEventListener('message', onMessage)
      window.removeEventListener('resize', onResize)
      cancelAnimationFrame(frame)
      mock.dispose()
    }
  }, [mock, theme])

  return (
    <div className="sx-aiw-frame-body">
      <SyntaxCourseAppCore
        app={mock.app}
        onConfirmPublish={() => mock.publishNow()}
        onResume={() => mock.jumpTo('live')}
        onDisconnect={() => mock.jumpTo('disconnected')}
      />
    </div>
  )
}

/** The page around the frame: a chat on a desk or on a phone, and the controls to put the card in each state. */
function PretendChat({ initialScenario = 'live', initialTheme, onChangeTheme }: AiWindowDevPageProps) {
  const [device, setDevice] = useState<Device>(() => (window.innerWidth < 640 ? 'phone' : 'desk'))
  const [scenario, setScenario] = useState<DemoScenario>(initialScenario)
  const [speed, setSpeed] = useState<DemoSpeed>('normal')
  const [ai, setAi] = useState<AiId>('claude')
  const [theme, setTheme] = useState<Theme>(() => initialTheme ?? (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'))
  const [mode, setMode] = useState<DisplayMode>('inline')
  const [height, setHeight] = useState(420)
  const [panelWidth, setPanelWidth] = useState(() => Math.round(Math.min(PANEL_MAX, Math.max(PANEL_MIN, window.innerWidth / 2))))
  const [said, setSaid] = useState<string[]>([])
  const frameRef = useRef<HTMLIFrameElement>(null)
  const ready = useRef(false)

  // The frame's address is fixed once, so changing a state never reloads it.
  const [src] = useState(() => `${window.location.pathname}?aiwFrame=1&theme=${theme}#/dev/ai-window`)
  const send = (message: ToFrame) => frameRef.current?.contentWindow?.postMessage({ sx: 'aiw', ...message }, window.location.origin)

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return
      const message = heard<FromFrame>(event)
      if (!message) return
      if (message.type === 'ready') {
        ready.current = true
        send({ type: 'scenario', scenario, ai })
      }
      if (message.type === 'height') setHeight(message.height)
      if (message.type === 'mode') {
        setMode(message.mode)
        send({ type: 'mode-set', mode: message.mode })
      }
      if (message.type === 'say') setSaid(list => [...list.slice(-2), message.text])
      if (message.type === 'open' && message.url.startsWith('#/')) window.open(`${window.location.pathname}${message.url}`, '_blank', 'noopener')
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    onChangeTheme?.(theme)
    if (ready.current) send({ type: 'theme', theme })
  }, [theme]) // eslint-disable-line react-hooks/exhaustive-deps

  const closePanel = () => {
    setMode('inline')
    send({ type: 'mode-set', mode: 'inline' })
  }
  const pick = (next: DemoScenario) => {
    setScenario(next)
    send({ type: 'scenario', scenario: next, ai })
  }

  // The side panel's edge can be dragged between the narrowest and widest panel Claude gives.
  const dragEdge = (event: ReactPointerEvent<HTMLDivElement>) => {
    const startX = event.clientX
    const startWidth = panelWidth
    const handle = event.currentTarget
    handle.setPointerCapture(event.pointerId)
    const move = (next: PointerEvent) => setPanelWidth(Math.round(Math.min(PANEL_MAX, Math.max(PANEL_MIN, startWidth + startX - next.clientX))))
    const stop = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', stop)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', stop)
  }

  const full = mode === 'fullscreen'
  const inPanel = full && device === 'desk'
  const frameHeight = device === 'phone' ? Math.min(height, PHONE_INLINE_CAP) : height
  const mark = aiChoice(ai).mark

  return (
    <div
      className="sx-aiw-host"
      data-device={device}
      data-mode={mode}
      style={{ ['--aiw-panel' as string]: `${panelWidth}px` }}
      data-testid="ai-window-prototype"
    >
      <header className="sx-aiw-controls" aria-label="Pretend Chat Controls">
        <div className="sx-aiw-group" role="group" aria-label="Device">
          <button type="button" aria-pressed={device === 'desk'} onClick={() => setDevice('desk')}>
            <Monitor size={14} aria-hidden="true" /> Desk
          </button>
          <button type="button" aria-pressed={device === 'phone'} onClick={() => setDevice('phone')}>
            <Smartphone size={14} aria-hidden="true" /> Phone
          </button>
        </div>
        <button type="button" className="sx-aiw-again" data-testid="proto-start-over" onClick={() => {
          setScenario('live')
          send({ type: 'start-over', speed, ai })
        }}>
          <RotateCcw size={13} aria-hidden="true" /> Play Again
        </button>
        <div className="sx-aiw-group" role="group" aria-label="State">
          {SCENARIOS.map(item => (
            <button key={item.id} type="button" aria-pressed={scenario === item.id} data-testid={`proto-state-${item.id}`} onClick={() => pick(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="sx-aiw-group" role="group" aria-label="Speed">
          {SPEEDS.map(item => (
            <button key={item.id} type="button" aria-pressed={speed === item.id} onClick={() => {
              setSpeed(item.id)
              send({ type: 'speed', speed: item.id })
            }}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="sx-aiw-group" role="group" aria-label="AI">
          {AIS.map(id => (
            <button key={id} type="button" aria-pressed={ai === id} onClick={() => {
              setAi(id)
              send({ type: 'scenario', scenario, ai: id })
            }}>
              {aiChoice(id).label}
            </button>
          ))}
        </div>
        <div className="sx-aiw-group" role="group" aria-label="Theme">
          {(['light', 'dark'] as const).map(item => (
            <button key={item} type="button" aria-pressed={theme === item} data-testid={`proto-theme-${item}`} onClick={() => setTheme(item)}>
              {item === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </header>

      <div className="sx-aiw-stage">
        <div className="sx-aiw-screen">
          <div className="sx-aiw-chat">
            <div className="sx-aiw-column">
              <p className="sx-aiw-note">A pretend chat. The card is in a frame the size a chat gives it.</p>
              <div className="sx-aiw-you">Make me a short course on the slope of a line, with an interactive graph and a few practice questions.</div>
              <div className="sx-aiw-ai">
                <img src={mark} alt="" className="sx-aiw-mark" />
                <p>I'll build it in Syntax. You can try each page while I work.</p>
              </div>
              {full && (
                <p className="sx-aiw-elsewhere">{inPanel ? 'Opened in the side panel' : 'Opened full screen'}</p>
              )}
              <iframe
                ref={frameRef}
                title="The Syntax card"
                src={src}
                className="sx-aiw-frame"
                style={full ? undefined : { height: frameHeight }}
              />
              {said.map((text, index) => (
                <div key={index} className="sx-aiw-you">{text}</div>
              ))}
            </div>
          </div>
          <div className="sx-aiw-composer" aria-hidden="true">
            <span>Reply</span>
            <ArrowUp size={16} />
          </div>

          {inPanel && (
            <div className="sx-aiw-panel-edge" role="separator" aria-orientation="vertical" aria-label={`Side Panel, ${panelWidth} Pixels Wide`} onPointerDown={dragEdge}>
              <span>{panelWidth}px</span>
            </div>
          )}
          {full && (
            <div className="sx-aiw-panel-head">
              <button type="button" className="sx-aiw-panel-close" aria-label={inPanel ? 'Close the Side Panel' : 'Close Full Screen'} onClick={closePanel}>
                <X size={16} aria-hidden="true" />
              </button>
              <span>Slope of a Line</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
