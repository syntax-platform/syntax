import { z } from 'zod'
import { cursorFits, FN_WORDS, type FnBox, type Item } from './entry.js'

export const item: z.ZodType<Item> = z.lazy(() => z.union([
  z.string().length(1),
  z.strictObject({
    box: z.enum(['fraction', 'power', 'root', ...(Object.keys(FN_WORDS) as FnBox[])]),
    rows: z.array(z.array(item)),
  }).refine(b => b.rows.length === (b.box === 'fraction' ? 2 : 1)),
]))
/** What stands in a box, as it is saved. */
export const keypadAnswer = z.strictObject({
  entry: z.array(item),
  cursor: z.strictObject({ path: z.array(z.int().nonnegative()), at: z.int().nonnegative() }),
  tried: z.array(z.string()),
}).refine(a => a.cursor.path.length % 2 === 0 && cursorFits(a.entry, a.cursor))
