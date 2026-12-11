/** The one brief a teacher sends for the piece they have open. */

export function simplifyBrief(name: string): string {
  const piece = name.trim() || 'this piece'
  return `Simplify “${piece}”. Use simpler wording, leave one action, and keep the check this piece already owns. Do not restyle it for taste.`
}

/**
 * The one piece the teacher has open. A layer inside that piece still names
 * the piece. Two pieces, or none, is not a single brief.
 */
export function selectedPieceName(
  frames: readonly { id: string; name: string }[],
  selectedIds: readonly string[],
  selected: { frameId?: string | null; selectedId?: string | null },
): string | null {
  const frameId = selected.frameId ?? selected.selectedId
  if (!frameId) return null
  const frame = frames.find((item) => item.id === frameId)
  if (!frame) return null
  const otherPiece = selectedIds.some((id) => id !== frame.id && frames.some((item) => item.id === id))
  return otherPiece ? null : frame.name
}
