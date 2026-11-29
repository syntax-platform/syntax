import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  PIXEL_EXPRESSIONS,
  PIXEL_STATES,
  PixelSema,
  type PixelStateName,
  type PixelTheme,
  type SemaExpressionName,
} from '@syntax/pixel-sema'

// Pixel Sema: the original bloub engine drawn as pixel art. Opt-in preview only; no app screen uses it.

const PANEL: Record<PixelTheme, { background: string; color: string }> = {
  light: { background: '#f6f7fb', color: '#5b6480' },
  dark: { background: '#11141d', color: '#9aa3bd' },
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure style={{ margin: 0, display: 'grid', justifyItems: 'center', gap: 6 }}>
      {children}
      <figcaption style={{ font: '600 11px/1.2 ui-monospace, monospace', letterSpacing: 0.4 }}>{label}</figcaption>
    </figure>
  )
}

function Panel({ theme, children }: { theme: PixelTheme; children: React.ReactNode }) {
  return (
    <section
      style={{
        ...PANEL[theme],
        padding: 20,
        borderRadius: 12,
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))',
        gap: 18,
      }}
    >
      {children}
    </section>
  )
}

function AllFaces() {
  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {(['light', 'dark'] as const).map((theme) => (
        <Panel key={theme} theme={theme}>
          {PIXEL_EXPRESSIONS.map((e) => (
            <Cell key={e.id} label={e.label}>
              <PixelSema expression={e.id} theme={theme} size={92} followCursor={false} />
            </Cell>
          ))}
        </Panel>
      ))}
    </div>
  )
}

function AllStates() {
  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {(['light', 'dark'] as const).map((theme) => (
        <Panel key={theme} theme={theme}>
          {PIXEL_STATES.map((s, i) => (
            <Cell key={s.id} label={s.label}>
              <PixelSema state={s.id} theme={theme} size={92} followCursor={false} seed={i + 1} />
            </Cell>
          ))}
        </Panel>
      ))}
    </div>
  )
}

function Interactive({ size }: { size: number }) {
  const [state, setState] = useState<PixelStateName>('idle')
  const [expression, setExpression] = useState<SemaExpressionName>('neutral')
  const [pokes, setPokes] = useState(0)
  return (
    <div style={{ display: 'grid', gap: 16, justifyItems: 'start' }}>
      <p style={{ margin: 0 }}>Move the pointer around. Click, tap or press Enter to poke. Drag to fling. Pokes: {pokes}</p>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <label>
          State{' '}
          <select value={state} onChange={(e) => setState(e.target.value as PixelStateName)}>
            {PIXEL_STATES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Expression{' '}
          <select value={expression} onChange={(e) => setExpression(e.target.value as SemaExpressionName)}>
            {PIXEL_EXPRESSIONS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div style={{ display: 'flex', gap: 32, alignItems: 'end', flexWrap: 'wrap' }}>
        {(['light', 'dark'] as const).map((theme) => (
          <div key={theme} style={{ ...PANEL[theme], padding: 32, borderRadius: 12 }}>
            <PixelSema state={state} expression={expression} theme={theme} size={size} onPoke={() => setPokes((n) => n + 1)} />
          </div>
        ))}
      </div>
    </div>
  )
}

const meta = {
  title: 'Pixel Sema/Gallery',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const Faces: Story = { render: () => <AllFaces /> }
export const States: Story = { render: () => <AllStates /> }
export const FollowsTheCursor: Story = { render: () => <Interactive size={240} /> }
export const Small: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 16, alignItems: 'end' }}>
      {[24, 32, 46, 64, 92, 138].map((s) => (
        <Cell key={s} label={`${s}px`}>
          <PixelSema size={s} followCursor />
        </Cell>
      ))}
    </div>
  ),
}
