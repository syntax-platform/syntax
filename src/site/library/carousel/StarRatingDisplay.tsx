// Calm Syntax lesson number badge (Lesson 1, Lesson 2, ...) replacing osu!'s rainbow star rating pill.

export function StarRatingDisplay({
  index,
  count,
  size,
  finished = false,
}: {
  index: number
  count: number
  size: 'small' | 'regular'
  finished?: boolean
}) {
  return (
    <span
      className="osu-star-rating"
      data-size={size}
      data-finished={finished || undefined}
      aria-label={`Lesson ${index + 1} of ${count}`}
    >
      <span className="osu-star-rating-label" aria-hidden="true">
        Lesson
      </span>
      <span className="osu-star-rating-text" aria-hidden="true">
        {index + 1}
      </span>
    </span>
  )
}
