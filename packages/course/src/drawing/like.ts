// The same picture again with one thing changed. An AI sends only the change; what is kept is always a whole drawing.
type Loose = Record<string, any>
const isObject = (value: unknown): value is Loose => !!value && typeof value === 'object' && !Array.isArray(value)

/** Fields that differ take the place of the old ones, null takes one out, and what is not named stays. */
function changed(old: unknown, change: unknown): unknown {
  if (!isObject(change) || !isObject(old)) return change
  const out: Loose = { ...old }
  for (const [name, value] of Object.entries(change)) {
    if (value === null) delete out[name]
    else out[name] = changed(old[name], value)
  }
  return out
}

/** `draw` in a change: {"1": {"count": 10}} changes the second thing, null takes it out, a list replaces all of it. */
function drawnAgain(old: Loose, { like: _, draw, ...rest }: Loose): Loose {
  const next = changed(old, rest) as Loose
  if (isObject(draw)) next.draw = (old.draw as unknown[]).flatMap((thing, i) => (draw[i] === null ? [] : [changed(thing, draw[i] ?? {})])).concat(Object.entries(draw).filter(([i, thing]) => Number(i) >= old.draw.length && thing).map(([, thing]) => thing))
  else if (draw) next.draw = draw
  return next
}

const pictureOf = (page: Loose | undefined): Loose | undefined =>
  (Array.isArray(page?.before) ? page.before : [page?.before]).map((part: Loose) => part?.figure ?? part).find((figure: Loose) => figure?.type === 'drawing') ?? page?.input?.picture ?? page?.picture

/** The pages with every {"like": 0} written out from the page it names. `fix` when there is no such picture. */
export function withPicturesLike(pages: readonly unknown[]): { pages: unknown[] } | { fix: string } {
  const out: unknown[] = []
  let fix = ''
  const whole = (picture: unknown, at: number): unknown => {
    if (!isObject(picture) || !('like' in picture)) return picture
    const old = Number.isInteger(picture.like) && picture.like < at ? pictureOf(out[picture.like] as Loose) : undefined
    if (!Array.isArray(old?.draw)) { fix ||= `Page ${at} draws its picture like page ${JSON.stringify(picture.like)}, and there is no drawing on that page before it. Give the number of an earlier page with one (the first page is 0), or send the whole drawing.`; return picture }
    const { type, ...drawing } = drawnAgain(old, picture)
    return picture.type ?? type ? { type: 'drawing', ...drawing } : drawing
  }
  for (const [at, page] of pages.entries()) {
    if (!isObject(page)) { out.push(page); continue }
    const inBefore = (part: unknown): unknown => isObject(part) && part.type === 'drawing' && 'like' in part ? whole(part, at) : (isObject(part) && isObject(part.figure) && 'like' in part.figure ? { ...part, figure: whole({ type: 'drawing', ...part.figure }, at) } : part)
    const { type: _, ...held } = (isObject(page.input?.picture) && 'like' in page.input.picture ? whole(page.input.picture, at) : {}) as Loose
    const { type: __, ...flat } = (isObject(page.picture) && 'like' in page.picture ? whole(page.picture, at) : {}) as Loose
    out.push({
      ...page,
      ...(page.before === undefined ? {} : { before: Array.isArray(page.before) ? page.before.map(inBefore) : inBefore(page.before) }),
      ...(Object.keys(held).length ? { input: { ...page.input, picture: held } } : {}),
      ...(Object.keys(flat).length ? { picture: flat } : {}),
    })
  }
  return fix ? { fix } : { pages: out }
}
