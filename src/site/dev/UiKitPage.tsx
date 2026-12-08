import { useState } from 'react'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import type { ColorModePreference } from '../theme/colorMode'
import { CountMark } from '../ui/countMark'
import { Island, IslandHeader, NotchedIsland } from '../ui/island'
import './uiKit.css'

export interface UiKitPageProps {
  colorMode: ColorModePreference
  onChangeColorMode: (next: ColorModePreference) => void
}

const YEAR_CHOICES: readonly CapsuleChoice<string>[] = [
  { value: 'rolling', label: 'Rolling year' },
  { value: '2026', label: '2026' },
  { value: '2025', label: '2025' },
]

const PERIOD_CHOICES: readonly CapsuleChoice<string>[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

const THEME_CHOICES: readonly CapsuleChoice<ColorModePreference>[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Auto' },
]

export function UiKitPage({ colorMode, onChangeColorMode }: UiKitPageProps) {
  const [yearChoice, setYearChoice] = useState('rolling')
  const [periodChoice, setPeriodChoice] = useState('week')

  return (
    <section className="sx-uikit-page" aria-label="UI kit" data-testid="page-dev-ui">
      <header className="sx-uikit-head">
        <div className="sx-uikit-title-row">
          <h1 className="sx-uikit-title">UI kit</h1>
          <CountMark>4 parts</CountMark>
        </div>
        <CapsuleControl
          choices={THEME_CHOICES}
          value={colorMode}
          onChange={onChangeColorMode}
          ariaLabel="Color mode"
          testId="uikit-theme-switch"
        />
      </header>

      <p className="sx-uikit-lead">
        Shared primitives for Thick tabs, notched outlines, count marks, and switch rows.
      </p>

      <h2 className="sx-uikit-section-label">Thick tab (Island)</h2>
      <div className="sx-uikit-grid-2">
        <Island data-testid="uikit-island-plain">
          <IslandHeader
            title="Plain Thick tab"
            subtitle="2px --sx-tab-line outline, 22px radius, page background, no shadow."
            count={<CountMark>3</CountMark>}
          />
          <div className="sx-uikit-rows">
            <div className="sx-uikit-row">
              <span>Grouped with hairlines</span>
              <span className="sx-uikit-row-meta">1px var(--sx-border)</span>
            </div>
            <div className="sx-uikit-row">
              <span>Never nested boxes</span>
              <span className="sx-uikit-row-meta">Space, hairline, or heading</span>
            </div>
            <div className="sx-uikit-row">
              <span>Responsive padding</span>
              <span className="sx-uikit-row-meta">24px desk, 18px phone</span>
            </div>
          </div>
        </Island>

        <Island interactive={true} data-testid="uikit-island-interactive">
          <IslandHeader
            title="Interactive Thick tab"
            subtitle="Used only when the whole tab is a link or action. Hover shifts the border to --sx-ink-subtle with no lift or rotation."
          />
          <div className="sx-uikit-rows">
            <div className="sx-uikit-row">
              <span>Border at rest</span>
              <span className="sx-uikit-row-meta">var(--sx-tab-line)</span>
            </div>
            <div className="sx-uikit-row">
              <span>Border on hover</span>
              <span className="sx-uikit-row-meta">var(--sx-ink-subtle)</span>
            </div>
          </div>
        </Island>
      </div>

      <h2 className="sx-uikit-section-label">Notch (NotchedIsland)</h2>
      <div className="sx-uikit-grid-2">
        <NotchedIsland
          notchSize={144}
          notchGap={10}
          notchAlign="center"
          data-testid="uikit-notched-center-144"
          notch={<div className="sx-uikit-avatar">144</div>}
        >
          <div className="sx-uikit-notch-copy is-center">
            <h3 className="sx-uikit-notch-title">Centre notch, 144px</h3>
            <p className="sx-uikit-notch-sub">Profile desktop avatar size, 10px gap, 10px joins.</p>
          </div>
        </NotchedIsland>

        <NotchedIsland
          notchSize={120}
          notchGap={10}
          notchAlign="center"
          data-testid="uikit-notched-center-120"
          notch={<div className="sx-uikit-avatar">120</div>}
        >
          <div className="sx-uikit-notch-copy is-center">
            <h3 className="sx-uikit-notch-title">Centre notch, 120px</h3>
            <p className="sx-uikit-notch-sub">Profile phone avatar size, 10px gap, 10px joins.</p>
          </div>
        </NotchedIsland>

        <NotchedIsland
          notchSize={96}
          notchGap={10}
          notchAlign="start"
          data-testid="uikit-notched-start-96"
          notch={<div className="sx-uikit-avatar is-sm">96</div>}
        >
          <div className="sx-uikit-notch-copy">
            <h3 className="sx-uikit-notch-title">Start notch, 96px</h3>
            <p className="sx-uikit-notch-sub">Left-aligned cutout, 10px gap.</p>
          </div>
        </NotchedIsland>

        <NotchedIsland
          notchSize={72}
          notchGap={8}
          notchAlign="start"
          data-testid="uikit-notched-start-72"
          notch={<div className="sx-uikit-avatar is-sm">72</div>}
        >
          <div className="sx-uikit-notch-copy">
            <h3 className="sx-uikit-notch-title">Start notch, 72px</h3>
            <p className="sx-uikit-notch-sub">Compact left-aligned cutout, 8px gap.</p>
          </div>
        </NotchedIsland>
      </div>

      <h2 className="sx-uikit-section-label">Count mark</h2>
      <Island data-testid="uikit-count-marks">
        <IslandHeader
          title="Count mark"
          subtitle="Outline shape in the Thick tab language (not a pill): 1.5px --sx-tab-line, radius 7px, height 20px, 12px tabular numbers."
        />
        <div className="sx-uikit-counts">
          <span className="sx-uikit-count-sample">
            <span>Library</span>
            <CountMark data-testid="uikit-count-library">39</CountMark>
          </span>
          <span className="sx-uikit-count-sample">
            <span>Extensions</span>
            <CountMark data-testid="uikit-count-extensions">15</CountMark>
          </span>
          <span className="sx-uikit-count-sample">
            <span>Filtered</span>
            <CountMark>4 of 12 courses</CountMark>
          </span>
          <span className="sx-uikit-count-sample">
            <span>Empty</span>
            <CountMark>0</CountMark>
          </span>
        </div>
      </Island>

      <h2 className="sx-uikit-section-label">Switch row</h2>
      <Island data-testid="uikit-switch-rows">
        <IslandHeader
          title="Switch row"
          subtitle="Segmented control with a sliding pill."
        />
        <div className="sx-uikit-switches">
          <CapsuleControl
            choices={YEAR_CHOICES}
            value={yearChoice}
            onChange={setYearChoice}
            ariaLabel="Calendar year"
            testId="uikit-switch-year"
          />
          <CapsuleControl
            choices={PERIOD_CHOICES}
            value={periodChoice}
            onChange={setPeriodChoice}
            ariaLabel="Chart period"
            testId="uikit-switch-period"
          />
          <CapsuleControl
            choices={THEME_CHOICES}
            value={colorMode}
            onChange={onChangeColorMode}
            ariaLabel="Theme"
            testId="uikit-switch-theme"
          />
        </div>
      </Island>
    </section>
  )
}
