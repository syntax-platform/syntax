// Converted from vendor/osu/osu/osu.Game/Screens/Select/PanelGroup.cs (MIT, Copyright (c) ppy Pty Ltd; see
// ./LICENCE). A Library section is the group; clicking toggles its expanded state with osu!'s icon width/chevron
// transition, glow fade, and pinned count pill.

import { ChevronDown } from 'lucide-react'
import { HEIGHTS } from './BeatmapCarousel'
import { colourProvider } from './OsuColour'
import { Panel, type PanelProps } from './Panel'

type GroupPanelProps = Omit<PanelProps, 'kind' | 'height' | 'background' | 'icon' | 'iconWidth' | 'children' | 'accentColour'> & {
  title: string
  count: number
}

export function PanelGroup({ title, count, ...panel }: GroupPanelProps) {
  return (
    <Panel
      {...panel}
      kind="group"
      height={HEIGHTS.group}
      iconWidth={panel.expanded ? 20 : 5}
      accentColour={colourProvider.Highlight1}
      label={`${title}, ${count} ${count === 1 ? 'course' : 'courses'}`}
      background={<div className="osu-group-background" />}
      icon={
        <span className="osu-group-icon" data-on={panel.expanded || undefined}>
          <ChevronDown strokeWidth={4} aria-hidden="true" />
        </span>
      }
      trailing={
        <span className="osu-group-count" aria-hidden="true">
          {count}
        </span>
      }
    >
      <div className="osu-group-base" aria-hidden="true" />
      <div className="osu-group-glow" data-on={panel.expanded || undefined} aria-hidden="true" />
      <div className="osu-group-row">
        <span className="osu-group-title">{title}</span>
      </div>
    </Panel>
  )
}
