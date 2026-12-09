import {
  filterActivityRecordsUpToToday,
  parseLocalDayKey,
  type LessonFinishRecord,
} from './index'

const DAY_MS = 86_400_000

export function computeStreakStats(
  records: readonly LessonFinishRecord[],
  todayKey: string,
): { currentStreak: number; bestStreak: number } {
  const valid = filterActivityRecordsUpToToday(records, todayKey)
  if (valid.length === 0) return { currentStreak: 0, bestStreak: 0 }

  const dayUtcs = Array.from(
    new Set(
      valid
        .map(rec => parseLocalDayKey(rec.localDay)?.utcMs)
        .filter((ms): ms is number => typeof ms === 'number'),
    ),
  ).sort((a, b) => a - b)

  if (dayUtcs.length === 0) return { currentStreak: 0, bestStreak: 0 }

  let bestStreak = 0
  let run = 0
  let prev: number | null = null
  for (const ms of dayUtcs) {
    if (prev !== null && ms - prev === DAY_MS) {
      run += 1
    } else {
      run = 1
    }
    if (run > bestStreak) bestStreak = run
    prev = ms
  }

  const todayUtc = parseLocalDayKey(todayKey)?.utcMs
  const daySet = new Set(dayUtcs)
  let currentStreak = 0
  if (todayUtc !== undefined) {
    let cursor = daySet.has(todayUtc)
      ? todayUtc
      : daySet.has(todayUtc - DAY_MS)
        ? todayUtc - DAY_MS
        : null
    while (cursor !== null && daySet.has(cursor)) {
      currentStreak += 1
      cursor -= DAY_MS
    }
  }

  return { currentStreak, bestStreak }
}

/** Whether a lesson was finished on each of the last seven days, oldest first, today last. */
export function lastSevenDays(records: readonly LessonFinishRecord[], todayKey: string): boolean[] {
  return lastSevenDayCounts(records, todayKey).map(count => count > 0)
}

/** Number of lessons finished on each of the last seven days, oldest first, today last. */
export function lastSevenDayCounts(
  records: readonly LessonFinishRecord[],
  todayKey: string,
): number[] {
  const todayUtc = parseLocalDayKey(todayKey)?.utcMs
  if (todayUtc === undefined) return Array.from({ length: 7 }, () => 0)
  const counts = new Map<number, number>()
  for (const rec of filterActivityRecordsUpToToday(records, todayKey)) {
    const ms = parseLocalDayKey(rec.localDay)?.utcMs
    if (typeof ms === 'number') {
      counts.set(ms, (counts.get(ms) ?? 0) + 1)
    }
  }
  return Array.from({ length: 7 }, (_, i) => counts.get(todayUtc - (6 - i) * DAY_MS) ?? 0)
}

/** The finished lessons of one of the last seven days. */
export interface StreakWeekDay {
  /** UTC midnight of the local day, for naming the weekday. */
  utcMs: number
  /** Records finished that day, in the order given. */
  records: LessonFinishRecord[]
}

/**
 * The last seven days, oldest first and today last, each with the lessons
 * finished on it. Feed it the one list of finished lessons
 * (finishedLessonRecords) so Home names the same lessons Profile counts.
 */
export function lastSevenDayLessons(
  records: readonly LessonFinishRecord[],
  todayKey: string,
): StreakWeekDay[] {
  const todayUtc = parseLocalDayKey(todayKey)?.utcMs
  if (todayUtc === undefined) return []
  const byDay = new Map<number, LessonFinishRecord[]>()
  for (const rec of filterActivityRecordsUpToToday(records, todayKey)) {
    const ms = parseLocalDayKey(rec.localDay)?.utcMs
    if (typeof ms !== 'number') continue
    const list = byDay.get(ms)
    if (list) list.push(rec)
    else byDay.set(ms, [rec])
  }
  return Array.from({ length: 7 }, (_, i) => {
    const utcMs = todayUtc - (6 - i) * DAY_MS
    return { utcMs, records: byDay.get(utcMs) ?? [] }
  })
}
