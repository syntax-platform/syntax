const ON_THE_PAGE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 6 })
/** A number as it stands on the page: 1,200 and −3. */
export const sayNumber = (value: number) => ON_THE_PAGE.format(value).replace('-', '−')

const LATEX = /\\d?frac\{(-?\d+)\}\{(\d+)\}/g
/** A number, with the sign or the letter right before it and what stands right after. */
const NUMBER = /(\p{L}?)([-−]?)(\d+(?:\.\d+)?)(?:\s?\/\s?(\d+))?(\p{L}*)/gu

/** The one number that an answer says: 7 for "7 degrees". Null for "7 or 8", "3x" and "seven". */
export function numberIn(label: string): number | null {
  const text = label.replace(LATEX, '$1/$2').replace(/[$*`]/g, '').replace(/(\d)(?:\{,\}|,)(?=\d{3}(?!\d))/g, '$1')
  if (/[=+×÷^<>≤≥√\\]|\d\s*[-−–:]\s*\d/.test(text)) return null
  const found = [...text.matchAll(NUMBER)]
  if (found.length !== 1) return null
  const [, before, sign, digits, under, after] = found[0]!
  if ((before && !sign) || after!.length === 1) return null
  const value = Number(digits) / Number(under ?? 1)
  if (!Number.isFinite(value)) return null
  // In "Apollo-7" the line joins two words.
  return sign && !before ? 0 - value : value
}
