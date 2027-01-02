/** The pictures of ours that a change can have ("art" in updates.json). Each is a file beside this one, and a line in arts.ts. */
export const ART_NAMES = ['robot', 'graph'] as const
export type ArtName = (typeof ART_NAMES)[number]
