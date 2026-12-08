import type { CourseCoverHue } from '../library/libraryModel'

/*
 * The small drawn things that make Home feel made, not stacked: shapes that sit
 * in the gaps of the board, a squiggle under the greeting, the path of a course's
 * lessons, and the week of the streak. Pure SVG and CSS. Nothing here measures
 * layout or runs a timer, so it costs nothing after the first paint.
 */

/** Shapes scattered in the board's gaps on a desk. Hidden on phones and from readers. */
export function HomeBoardShapes() {
  return (
    <div className="sx-home-shapes" aria-hidden="true">
      <svg className="sx-shape sx-shape-squiggle" viewBox="0 0 120 24">
        <path d="M4 14c10-12 18 12 28 0s18 12 28 0 18 12 28 0 18 12 28 0" />
      </svg>
      <svg className="sx-shape sx-shape-ring" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="14" />
      </svg>
      <svg className="sx-shape sx-shape-plus" viewBox="0 0 24 24">
        <path d="M12 3v18M3 12h18" />
      </svg>
      <svg className="sx-shape sx-shape-tri" viewBox="0 0 36 32">
        <path d="M18 4 32 28H4Z" />
      </svg>
      <svg className="sx-shape sx-shape-dots" viewBox="0 0 48 16">
        <circle cx="6" cy="8" r="3" />
        <circle cx="24" cy="8" r="3" />
        <circle cx="42" cy="8" r="3" />
      </svg>
      <svg className="sx-shape sx-shape-semi" viewBox="0 0 20 40">
        <circle cx="10" cy="9" r="6" />
        <path d="M10 22a6 6 0 0 1 6 6c0 5-4 9-9 11" />
      </svg>
    </div>
  )
}

/** A hand-drawn underline for the greeting. */
export function GreetingSquiggle() {
  return (
    <svg className="sx-greeting-squiggle" viewBox="0 0 160 12" aria-hidden="true">
      <path d="M2 8c14-8 26 4 40 0s26-8 40-2 26 6 40 0 26-6 36-2" />
    </svg>
  )
}

const PATH_MAX_NODES = 10

/**
 * The lessons of a course as stones on a winding path: finished ones filled,
 * the next one ringed, the rest hollow. Courses longer than ten lessons are
 * drawn as ten stones, scaled, so the path always fits its tile.
 */
export function LessonPath({
  total,
  done,
  hue,
}: {
  total: number
  done: number
  hue: CourseCoverHue
}) {
  if (total <= 0) return null
  const nodes = Math.min(total, PATH_MAX_NODES)
  const doneNodes = Math.round((Math.min(done, total) / total) * nodes)
  const width = 280
  const step = nodes > 1 ? (width - 16) / (nodes - 1) : 0
  const points = Array.from({ length: nodes }, (_, i) => ({
    x: 8 + i * step,
    y: i % 2 === 0 ? 10 : 22,
  }))
  const line = points
    .map((p, i) => {
      if (i === 0) return `M${p.x} ${p.y}`
      const prev = points[i - 1]
      const mid = (prev.x + p.x) / 2
      return `C${mid} ${prev.y} ${mid} ${p.y} ${p.x} ${p.y}`
    })
    .join(' ')

  return (
    <svg
      className="sx-lesson-path"
      viewBox={`0 0 ${width} 32`}
      style={{ ['--path-ink' as string]: `var(--sx-cov-${hue}-ln)` }}
      aria-hidden="true"
      data-testid="home-lesson-path"
    >
      <path className="sx-lesson-path-line" d={line} />
      {points.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={i === doneNodes ? 5.5 : 4.5}
          className={
            i < doneNodes
              ? 'sx-lesson-stone is-done'
              : i === doneNodes
                ? 'sx-lesson-stone is-next'
                : 'sx-lesson-stone'
          }
        />
      ))}
    </svg>
  )
}

/** The streak as a big number and the last seven days as dots, today last. */
export function StreakTile({ current, week }: { current: number; week: boolean[] }) {
  const label = current === 1 ? 'day' : 'days'
  return (
    <section className="sx-island sx-home-streak" aria-label={`${current} ${label} in a row`} data-testid="home-streak">
      <svg className="sx-home-streak-spark" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4Z" />
      </svg>
      <p className="sx-home-streak-num">{current}</p>
      <p className="sx-home-streak-label">{label} in a row</p>
      <ol className="sx-home-streak-week" aria-hidden="true">
        {week.map((active, i) => (
          <li key={i} className={active ? 'is-active' : undefined} data-today={i === 6 || undefined} />
        ))}
      </ol>
    </section>
  )
}
