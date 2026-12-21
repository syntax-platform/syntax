// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapDetailsArea.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapDetailsArea.Header.cs
//   vendor/osu/osu/osu.Game/Screens/Select/BeatmapDetailsArea.WedgeSelector.cs
// Mirrored onto the right of the screen. There are no rankings, so the header holds one tab, Details, and in the
// leaderboard controls' place the button for the course's full details.

import { Info } from 'lucide-react'
import type { ReactNode } from 'react'

export function BeatmapDetailsArea({ onDetails, children }: { onDetails: () => void; children: ReactNode }) {
  return (
    <div className="osu-details-area">
      <div className="osu-details-header">
        <div className="osu-details-header-padding">
          <span className="osu-wedge-selector" role="tablist" aria-label="Course">
            <span className="osu-wedge-selector-tab" role="tab" aria-selected="true">
              <span className="osu-unshear">Details</span>
            </span>
          </span>
          <button type="button" className="osu-sheared-button" onClick={onDetails} data-testid="carousel-details">
            <span className="osu-unshear">
              <Info aria-hidden="true" />
              More
            </span>
          </button>
        </div>
      </div>
      <div className="osu-details-content">{children}</div>
    </div>
  )
}
