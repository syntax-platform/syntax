// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) Kevin Goedecke and the Doop contributors
// Adapted from Doop's src/components/ZoomControls.tsx (commit 1707dd1f): step out, the level, step in, and
// the level written by the canvas straight into its label, so moving the camera renders nothing here.
import type { RefObject } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'

export function FloatingBar({
  zoomLabel,
  onZoomOut,
  onZoomIn,
  onFit,
}: {
  zoomLabel: RefObject<HTMLSpanElement | null>
  onZoomOut: () => void
  onZoomIn: () => void
  onFit: () => void
}) {
  return (
    <div className="sx-ws-bar" role="toolbar" aria-label="Zoom" data-testid="ws-bar">
      <button type="button" className="sx-ws-bar-btn" aria-label="Zoom Out" onClick={onZoomOut}>
        <Minus size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <span ref={zoomLabel} className="sx-ws-bar-level" aria-live="off" data-testid="ws-zoom">
        100%
      </span>
      <button type="button" className="sx-ws-bar-btn" aria-label="Zoom In" onClick={onZoomIn}>
        <Plus size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <span className="sx-ws-bar-line" aria-hidden="true" />
      <button type="button" className="sx-ws-bar-btn is-word" onClick={onFit} data-testid="ws-fit">
        <Maximize size={14} strokeWidth={2} aria-hidden="true" />
        Fit
      </button>
    </div>
  )
}
