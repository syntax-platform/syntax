const bare = (words: string) => words.replace(/[$`*]/g, '').trim().toLowerCase()

/** The bar an answer speaks of: by its name, by a name the bar has short ("Mon" for Monday), or by its number. Null when
 *  it is none of them, or could be two. */
export function barOf(answer: string, bars: readonly { label: string; value: number }[]): number | null {
  const said = bare(answer)
  const only = (test: (bar: { label: string; value: number }) => boolean) => {
    const found = bars.flatMap((bar, i) => (test(bar) ? [i] : []))
    return found.length === 1 ? found[0]! : null
  }
  return only(bar => bare(bar.label) === said)
    ?? only(bar => bare(bar.label).length >= 3 && !said.includes(' ') && said.startsWith(bare(bar.label)))
    ?? (bars.some(bar => bare(bar.label) === said) ? null : only(bar => String(bar.value) === said))
}
