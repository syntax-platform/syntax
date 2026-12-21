// Converted from vendor/osu/osu/osu.Game/Screens/Select/PanelGroup.cs (MIT, Copyright (c) ppy Pty Ltd; see
// ./LICENCE). A Library section is the group, and is always expanded. The count pill is left out, as Syntax shows no
// count beside a section's title, and so are the triangles.

import { ChevronDown } from 'lucide-react'
import { HEIGHTS } from './BeatmapCarousel'
import { colourProvider } from './OsuColour'
import { Panel, type PanelProps } from './Panel'

type GroupPanelProps = Omit<PanelProps, 'kind' | 'height' | 'background' | 'icon' | 'iconWidth' | 'children' | 'accentColour'> & {
  title: string
}

export function PanelGroup({ title, ...panel }: GroupPanelProps) {
  return (
    <Panel
      {...panel}
      kind="group"
      height={HEIGHTS.group}
      iconWidth={panel.expanded ? 20 : 5}
      accentColour={colourProvider.Highlight1}
      background={<div className="osu-group-background" />}
      icon={
        <span className="osu-group-icon" data-on={panel.expanded || undefined}>
          <ChevronDown strokeWidth={4} aria-hidden="true" />
        </span>
      }
    >
      <div className="osu-group-base" aria-hidden="true" />
      <div className="osu-group-glow" data-on={panel.expanded || undefined} aria-hidden="true" />
      <span className="osu-group-title">{title}</span>
    </Panel>
  )
}
