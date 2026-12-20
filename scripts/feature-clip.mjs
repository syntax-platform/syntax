#!/usr/bin/env node
// Turns one preview recording into a short, small clip for pull requests and What's New.
//   npm run clip -- <recording> [--gif] [--output clip.mp4] (--help lists the rest)
//
// Adapted from T3 Code (scripts/whats-new-clip.ts at f15c6d26), MIT License, Copyright (c) 2026 T3 Tools Inc.
// (THIRD-PARTY-NOTICES.md). Theirs is written with Effect; this is the same logic in plain Node.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'

const FRAME_RATE = 30
const GIF_FRAME_RATE = 15
const GIF_WIDTH = 800

const formatBytes = bytes => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(2)} MB` : `${Math.round(bytes / 1024)} KB`)

// A UI recording changes a few percent of the frame at most. At this analysis width a row swap scores about 0.003, a
// hover highlight about 0.0004, and a one-second timer tick about 0.0001. Whole-frame freeze detection treats all three
// as frozen, so activity is read from per-frame scene scores instead.
const ANALYSIS_WIDTH = 640
const ACTIVITY_SCORE = 0.0003
// The cursor glides for 300 ms before the change it causes, and those frames score below the threshold, so each change
// keeps a little more than that before it.
const LEAD_SECONDS = 0.35

/** Per-frame `[seconds, score]` pairs from `select='gte(scene,0)',metadata=print` output. */
function sceneScores(log) {
  const scores = []
  let seconds = 0
  for (const line of log.split('\n')) {
    const time = /pts_time:([\d.]+)/.exec(line)
    if (time) seconds = Number(time[1])
    const score = /lavfi\.scene_score=([\d.]+)/.exec(line)
    if (score) scores.push([seconds, Number(score[1])])
  }
  return scores
}

/**
 * Spans to keep: each visible change with the cursor glide before it and `holdSeconds` after it, so a pause still reads
 * as one and the rest of the dead air is cut. A recording with no detectable change is kept whole.
 */
export function keptSegments(scores, holdSeconds) {
  const kept = []
  for (const [seconds, score] of scores) {
    if (score < ACTIVITY_SCORE) continue
    const start = Math.max(0, seconds - LEAD_SECONDS)
    const end = seconds + holdSeconds
    const last = kept.at(-1)
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else kept.push([start, end])
  }
  return kept
}

const TOOLS = { ffmpeg: process.env.FFMPEG || 'ffmpeg', ffprobe: process.env.FFPROBE || 'ffprobe' }

const run = (tool, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(TOOLS[tool], args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', chunk => (stdout += chunk))
    child.stderr.on('data', chunk => (stderr += chunk))
    child.once('error', () => reject(new Error(`${tool} was not found. Install ffmpeg, which includes ffprobe, or name each in FFMPEG and FFPROBE, and retry.`)))
    child.once('close', code => (code === 0 ? resolve(stdout) : reject(new Error(`${tool} exited with code ${code}.\n${stderr.trim().split('\n').slice(-12).join('\n').slice(-2000)}`))))
  })

const probeSeconds = async file => Number((await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file])).trim())

export async function makeClip({ recording: given, output: wanted, holdMs, maxBytes, maxSeconds, maxWidth, posterAt, gif: withGif }) {
  const recording = path.resolve(given)
  if (!existsSync(recording)) throw new Error(`No recording at ${recording}.`)
  await run('ffmpeg', ['-version'])
  // Some builds of ffmpeg (Homebrew's among them) have no WebP encoder: the poster is then a PNG.
  const webp = (await run('ffmpeg', ['-hide_banner', '-encoders'])).includes('libwebp')
  await run('ffprobe', ['-version'])

  const parsed = path.parse(recording)
  const output = wanted ? path.resolve(wanted) : path.join(parsed.dir, `${parsed.name}.clip.mp4`)
  mkdirSync(path.dirname(output), { recursive: true })
  const base = output.replace(/\.mp4$/i, '')
  const poster = `${base}.${webp ? 'webp' : 'png'}`
  const gif = `${base}.gif`

  // Recordings are variable frame rate; both passes resample to the output rate first so the times found here are the
  // times cut there.
  const scores = sceneScores(
    await run('ffmpeg', ['-hide_banner', '-v', 'error', '-i', recording, '-map', '0:v:0', '-an', '-vf', `fps=${FRAME_RATE},scale=${ANALYSIS_WIDTH}:-2,select='gte(scene,0)',metadata=print:file=-`, '-f', 'null', '-']),
  )
  // MediaRecorder WebM has no duration header, so take it from the last decoded frame.
  const sourceSeconds = (scores.at(-1)?.[0] ?? 0) + 1 / FRAME_RATE
  const select = keptSegments(scores, holdMs / 1000).map(([start, end]) => `between(t,${start.toFixed(3)},${end.toFixed(3)})`).join('+')
  const filters = [`fps=${FRAME_RATE}`, `select='${select || '1'}'`, `setpts=N/${FRAME_RATE}/TB`, `scale='trunc(min(${maxWidth},iw)/2)*2':-2:flags=lanczos`].join(',')
  await run('ffmpeg', ['-hide_banner', '-y', '-i', recording, '-map', '0:v:0', '-an', '-vf', filters, '-r', String(FRAME_RATE), '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', output])

  const clipSeconds = await probeSeconds(output)
  const clipBytes = statSync(output).size
  const at = Math.min(Math.max(0, posterAt ?? clipSeconds / 2), Math.max(0, clipSeconds - 0.05))
  await run('ffmpeg', ['-hide_banner', '-y', '-ss', String(at), '-i', output, '-frames:v', '1', ...(webp ? ['-c:v', 'libwebp', '-quality', '85'] : []), poster])
  if (withGif) {
    const palette = `fps=${GIF_FRAME_RATE},scale='min(${GIF_WIDTH},iw)':-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`
    await run('ffmpeg', ['-hide_banner', '-y', '-i', output, '-vf', palette, gif])
  }

  console.log(`recording ${recording}  ${sourceSeconds.toFixed(2)} s  ${formatBytes(statSync(recording).size)}`)
  console.log(`clip      ${output}  ${clipSeconds.toFixed(2)} s  ${formatBytes(clipBytes)}`)
  console.log(`poster    ${poster}  ${formatBytes(statSync(poster).size)}`)
  if (withGif) console.log(`gif       ${gif}  ${formatBytes(statSync(gif).size)}`)
  if (clipBytes > maxBytes || clipSeconds > maxSeconds)
    throw new Error(`${output} is ${formatBytes(clipBytes)} and ${clipSeconds.toFixed(2)} s; the budget is ${formatBytes(maxBytes)} and ${maxSeconds} s. Record fewer steps, or raise --max-bytes / --max-seconds.`)
}

const HELP = `Cut dead air from a preview recording and write a 30 fps H.264 clip, a WebP poster (PNG where ffmpeg has no WebP), and optionally a GIF.

  npm run clip -- <recording> [flags]

  --output <path>      Clip path; defaults to <recording>.clip.mp4. Poster and GIF share it.
  --gif                Also write a GIF; GitHub pull request bodies do not play external MP4.
  --hold-ms <n>        How much of each pause to keep before cutting the rest (400).
  --max-bytes <n>      Fail when the clip is larger than this (1500000).
  --max-seconds <n>    Fail when the clip is longer than this (12).
  --max-width <n>      Downscale wider recordings to this width (1280).
  --poster-at <s>      Clip time in seconds for the poster frame; defaults to the middle.`

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const text = { type: 'string' }
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { output: text, gif: { type: 'boolean' }, help: { type: 'boolean' }, 'hold-ms': text, 'max-bytes': text, 'max-seconds': text, 'max-width': text, 'poster-at': text },
  })
  if (values.help || positionals.length !== 1) {
    console.log(HELP)
    process.exit(values.help ? 0 : 2)
  }
  const number = (name, otherwise) => {
    const value = values[name] === undefined ? otherwise : Number(values[name])
    if (Number.isNaN(value)) throw new Error(`--${name} needs a number.`)
    return value
  }
  try {
    await makeClip({
      recording: positionals[0], output: values.output, gif: values.gif ?? false, holdMs: number('hold-ms', 400), maxBytes: number('max-bytes', 1_500_000),
      maxSeconds: number('max-seconds', 12), maxWidth: number('max-width', 1280), posterAt: number('poster-at', undefined),
    })
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
