import type { ComponentType } from 'react'
import { logWarn } from '../log'

export interface SlotEntry {
  id: string
  slot: string
  label: string
  order?: number
  Component: ComponentType<Record<string, unknown>>
}

const EMPTY_LIST: readonly SlotEntry[] = Object.freeze([])

const entriesBySlot = new Map<string, SlotEntry[]>()
const snapshotsBySlot = new Map<string, readonly SlotEntry[]>()
const listeners = new Set<() => void>()

function emitChange(): void {
  for (const listener of listeners) {
    listener()
  }
}

function rebuildSnapshot(slotName: string): void {
  const list = entriesBySlot.get(slotName)
  if (!list || list.length === 0) {
    snapshotsBySlot.delete(slotName)
    return
  }
  const sorted = [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  snapshotsBySlot.set(slotName, Object.freeze(sorted))
}

export function registerSlot(entry: SlotEntry): () => void {
  const list = entriesBySlot.get(entry.slot) ?? []
  const existingIndex = list.findIndex(item => item.id === entry.id)

  if (existingIndex >= 0) {
    logWarn(
      'slots',
      'slots.duplicate_replaced',
      `Replaced existing slot entry "${entry.id}" in "${entry.slot}".`,
      { slot: entry.slot, id: entry.id },
    )
    list[existingIndex] = entry
  } else {
    list.push(entry)
  }

  entriesBySlot.set(entry.slot, list)
  rebuildSnapshot(entry.slot)
  emitChange()

  let active = true
  return () => {
    if (!active) return
    active = false
    const current = entriesBySlot.get(entry.slot)
    if (!current) return
    const next = current.filter(item => item !== entry)
    if (next.length === 0) {
      entriesBySlot.delete(entry.slot)
    } else {
      entriesBySlot.set(entry.slot, next)
    }
    rebuildSnapshot(entry.slot)
    emitChange()
  }
}

export function getSlotEntries(slotName: string): readonly SlotEntry[] {
  return snapshotsBySlot.get(slotName) ?? EMPTY_LIST
}

export function subscribeSlots(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function clearSlots(slotName?: string): void {
  if (slotName) {
    entriesBySlot.delete(slotName)
    snapshotsBySlot.delete(slotName)
  } else {
    entriesBySlot.clear()
    snapshotsBySlot.clear()
  }
  emitChange()
}
