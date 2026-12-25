const VOWEL = 'aeiouyàáâãäåæèéêëìíîïòóôõöøùúûüýœ'
const SYLLABLE = new RegExp(`([${VOWEL}][^${VOWEL}]*?)(?=[^${VOWEL}][${VOWEL}])`, 'giu')
const LONG = /\p{L}{14,}/gu

/** Lets a very long word break with a hyphen between two syllables, where a card is too narrow for it. A browser only
 *  does this for a language it was told, and a course does not say which language each card is in. */
export function softened(label: string): string {
  if (/[$`]/.test(label)) return label
  return label.replace(LONG, word => word.slice(0, 2) + word.slice(2, -3).replace(SYLLABLE, '$1\u00ad') + word.slice(-3))
}
