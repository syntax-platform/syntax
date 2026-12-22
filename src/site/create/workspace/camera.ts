// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) Kevin Goedecke and the Doop contributors
// Adapted from Doop's src/lib/zoomTool.ts, src/lib/viewFit.ts and the wheel handler and follow step of
// src/components/Stage.tsx (commit 1707dd1f). Points are stage pixels: the stage's top-left is 0, 0.

/** Where the world's 0, 0 sits on the stage, and how large one world pixel is drawn. */
export interface Camera {
  x: number
  y: number
  zoom: number
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** How far in from each edge of the stage the open canvas begins, past the bars drawn over it. */
export interface Insets {
  top: number
  right: number
  bottom: number
  left: number
}

export const ZOOM = { min: 0.1, max: 4 } as const

/** One press of zoom in or out. */
export const ZOOM_STEP = 1.25

/** The room a fitted box keeps from the open area's edges, in stage pixels. */
export const FIT_PAD = 48

/** How far the camera moves toward its target each frame while it glides. */
export const GLIDE = 0.35

const clampZoom = (zoom: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, zoom))

/** The camera zoomed by `factor`, the world point under `at` staying where it is. */
export function zoomAtPoint(cam: Camera, at: { x: number; y: number }, factor: number): Camera {
  const base = cam.zoom > 0 && Number.isFinite(cam.zoom) ? cam.zoom : 1
  if (!Number.isFinite(factor) || factor <= 0) return { ...cam, zoom: clampZoom(base) }
  const zoom = clampZoom(base * factor)
  const scale = zoom / base
  return { x: at.x - (at.x - cam.x) * scale, y: at.y - (at.y - cam.y) * scale, zoom }
}

/** The room between two insets along one axis. A stage too small for them falls back to the whole axis. */
function span(size: number, start: number, end: number): { from: number; length: number } {
  const length = size - start - end
  return length > FIT_PAD * 2 ? { from: start, length } : { from: 0, length: size }
}

/** The camera that fits `box` into the uncovered part of the stage, centred there, never past `most`. */
export function fitBox(box: Box, stage: { width: number; height: number }, insets: Insets, most = 1): Camera {
  if (stage.width <= 0 || stage.height <= 0) return { x: 0, y: 0, zoom: clampZoom(most) }
  const across = span(stage.width, insets.left, insets.right)
  const down = span(stage.height, insets.top, insets.bottom)
  const fits = Math.min(
    (across.length - FIT_PAD * 2) / Math.max(1, box.width),
    (down.length - FIT_PAD * 2) / Math.max(1, box.height),
  )
  const zoom = clampZoom(Math.min(most, fits))
  return {
    x: across.from + (across.length - box.width * zoom) / 2 - box.x * zoom,
    y: down.from + (down.length - box.height * zoom) / 2 - box.y * zoom,
    zoom,
  }
}

/** Wheel turns summed over one frame: a pan, or a zoom about the pointer when Ctrl or Cmd is held (a trackpad pinch). */
export interface WheelTurns {
  panX: number
  panY: number
  zoom: number
  at: { x: number; y: number }
}

export const NO_TURNS: WheelTurns = { panX: 0, panY: 0, zoom: 0, at: { x: 0, y: 0 } }

/** Adds one wheel event to the turns of this frame. Each zoom turn is clamped, so a mouse wheel's notch never jumps. */
export function addWheel(
  turns: WheelTurns,
  event: { deltaX: number; deltaY: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean },
  at: { x: number; y: number },
): WheelTurns {
  const dx = Number.isFinite(event.deltaX) ? event.deltaX : 0
  const dy = Number.isFinite(event.deltaY) ? event.deltaY : 0
  if (event.ctrlKey || event.metaKey) return { ...turns, zoom: turns.zoom + Math.max(-40, Math.min(40, dy)), at }
  if (event.shiftKey && dx === 0) return { ...turns, panX: turns.panX + dy }
  return { ...turns, panX: turns.panX + dx, panY: turns.panY + dy }
}

/** The camera after a frame's wheel turns. exp(-delta / 100) is the browser's own pinch to wheel mapping. */
export function applyWheel(cam: Camera, turns: WheelTurns): Camera {
  const zoomed = turns.zoom === 0 ? cam : zoomAtPoint(cam, turns.at, Math.exp(-turns.zoom * 0.01))
  return { x: zoomed.x - turns.panX, y: zoomed.y - turns.panY, zoom: zoomed.zoom }
}

/** One frame of a glide toward `to`, and whether it has arrived. */
export function glide(from: Camera, to: Camera): { camera: Camera; done: boolean } {
  const next = {
    x: from.x + (to.x - from.x) * GLIDE,
    y: from.y + (to.y - from.y) * GLIDE,
    zoom: from.zoom + (to.zoom - from.zoom) * GLIDE,
  }
  const done = Math.abs(next.x - to.x) < 0.5 && Math.abs(next.y - to.y) < 0.5 && Math.abs(next.zoom - to.zoom) < 0.001
  return { camera: done ? to : next, done }
}

/** The world point under a stage point. */
export function toWorld(cam: Camera, at: { x: number; y: number }): { x: number; y: number } {
  return { x: (at.x - cam.x) / cam.zoom, y: (at.y - cam.y) / cam.zoom }
}

/** The part of the world the stage shows. */
export function seenBox(cam: Camera, stage: { width: number; height: number }): Box {
  return { x: -cam.x / cam.zoom, y: -cam.y / cam.zoom, width: stage.width / cam.zoom, height: stage.height / cam.zoom }
}
