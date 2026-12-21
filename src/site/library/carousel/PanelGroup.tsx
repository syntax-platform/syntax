// Converted from vendor/osu/osu/osu.Game/Screens/Select/PanelGroup.cs (MIT, Copyright (c) ppy Pty Ltd; see
// ./LICENCE). Styled as a calm Syntax section header in the curved list.

import { ChevronDown } from 'lucide-react'
import { memo } from 'react'
import { HEIGHTS } from './BeatmapCarousel'
import { Panel, type PanelProps } from './Panel'

type GroupPanelProps = Omit<PanelProps, 'kind' | 'height' | 'background' | 'icon' | 'iconWidth' | 'children'> & {
  title: string
}

export const PanelGroup = memo(function PanelGroup({ title, ...panel }: GroupPanelProps) {
  return (
    <Panel
      {...panel}
      kind="group"
      height={HEIGHTS.group}
      iconWidth={panel.expanded ? 20 : 5}
      background={<div className="osu-group-background" />}
      icon={
        <span className="osu-group-icon" data-on={panel.expanded || undefined}>
          <ChevronDown strokeWidth={2.5} aria-hidden="true" />
        </span>
      }
    >
      <div className="osu-group-base" aria-hidden="true" />
      <span className="osu-group-title">{title}</span>
    </Panel>
  )
})
