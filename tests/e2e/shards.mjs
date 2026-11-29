// Longest-first scheduling follows T3 Code's weighted shard sequencer.
// A file is the unit of isolation so its fixtures stay together in one runner.
export function splitByDuration(files, timings, count) {
  if (!Number.isSafeInteger(count) || count < 1 || count > files.length) {
    throw new Error('Shard count must be between 1 and the number of test files.')
  }
  const defaultSeconds = 30
  const seconds = file => timings[file] ?? defaultSeconds
  const ordered = files.toSorted((a, b) => seconds(b) - seconds(a) || a.localeCompare(b, 'en'))
  const shards = Array.from({ length: count }, () => ({ files: [], seconds: 0 }))
  for (const file of ordered) {
    const lightest = shards.reduce((best, shard) => shard.seconds < best.seconds ? shard : best)
    lightest.files.push(file)
    lightest.seconds += seconds(file)
  }
  return shards.map(shard => shard.files)
}
