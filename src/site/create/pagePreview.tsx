// One source for page kind names and one-line previews, shared by Create and the chat card.

export const KIND_NAMES: Record<string, string> = {
  text: 'Read',
  passage: 'Read a Passage',
  'read-code': 'Read Code', 'run-code': 'Read a Program', 'explain-program': 'Explain a Program',
  'write-code': 'Write Code',
  'choose-one': 'Choose One',
  'choose-many': 'Choose Many',
  keypad: 'Keypad',
  plot: 'Graph',
  'match-pairs': 'Match Pairs',
  'fill-gaps': 'Fill the Gaps',
  'put-in-order': 'Put in Order',
  'build-from-tiles': 'Build From Tiles',
  'change-and-see': 'Change and See',
  'solve-clues': 'Solve the Clues',
}

export function kindName(kind: string): string {
  return KIND_NAMES[kind] ?? kind.replace(/(^|-)(\w)/g, (_, gap: string, letter: string) => (gap ? ' ' : '') + letter.toUpperCase())
}

export function previewLine(input: Record<string, unknown>, fallback = ''): string {
  for (const key of ['prompt', 'title', 'body', 'text', 'why']) {
    const value = input[key]
    if (typeof value === 'string' && value.trim()) {
      const clean = value.trim().replace(/\s+/g, ' ')
      return clean.length > 90 ? `${clean.slice(0, 87)}...` : clean
    }
  }
  return fallback || 'Interactive page'
}
