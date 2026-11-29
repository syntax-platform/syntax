// Compares two capture folders image by image.
//
//   node tests/parity/compare.mjs --a .parity/baseline --b .parity/candidate [--max-pixels 0] [--diff .parity/diff] [--partial]
//
// Exit 0 when every image pair differs by at most --max-pixels pixels and both folders hold the
// same set of images; exit 1 otherwise. Prints one JSON summary line and writes report.json and
// diff images into the diff folder.
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'

const { values: args } = parseArgs({
  options: {
    a: { type: 'string' },
    b: { type: 'string' },
    'max-pixels': { type: 'string', default: '0' },
    partial: { type: 'boolean', default: false },
    diff: { type: 'string' },
  },
})
if (!args.a || !args.b) {
  console.error('Usage: node tests/parity/compare.mjs --a <folder> --b <folder> [--max-pixels 0] [--diff <folder>] [--partial]')
  process.exit(2)
}
const maxPixels = Number(args['max-pixels'])
if (!Number.isSafeInteger(maxPixels) || maxPixels < 0) throw new Error('--max-pixels must be a nonnegative integer.')
const diffDir = args.diff ?? path.join(path.dirname(args.b), `diff-${path.basename(args.a)}-${path.basename(args.b)}`)
fs.mkdirSync(diffDir, { recursive: true })

// Only screenshots listed in a finished capture's capture.json count, and the folder must hold
// exactly those, so a partial or stale capture cannot pass.
const pngs = dir => {
  const manifest = path.join(dir, 'capture.json')
  if (!fs.existsSync(manifest)) throw new Error(`${dir} has no capture.json, so its capture did not finish.`)
  const capture = JSON.parse(fs.readFileSync(manifest, 'utf8'))
  if (capture.complete !== true && !args.partial) throw new Error(`${dir} is a partial capture (made with --only). Pass --partial to compare partial captures on purpose.`)
  const listed = new Set(capture.results.map(r => r.file))
  const onDisk = new Set(fs.readdirSync(dir).filter(f => f.endsWith('.png')))
  const extra = [...onDisk].filter(f => !listed.has(f))
  const missing = [...listed].filter(f => !onDisk.has(f))
  if (extra.length || missing.length) throw new Error(`${dir} does not match its capture.json. Extra: ${extra.join(', ') || 'none'}. Missing: ${missing.join(', ') || 'none'}.`)
  return listed
}
const setA = pngs(args.a)
const setB = pngs(args.b)
if (!setA.size || !setB.size) throw new Error('Each capture folder must contain screenshots.')
const rows = []
for (const file of [...new Set([...setA, ...setB])].sort()) {
  if (!setA.has(file) || !setB.has(file)) {
    rows.push({ file, status: 'missing', missingIn: setA.has(file) ? 'b' : 'a' })
    continue
  }
  const imgA = PNG.sync.read(fs.readFileSync(path.join(args.a, file)))
  const imgB = PNG.sync.read(fs.readFileSync(path.join(args.b, file)))
  if (imgA.width !== imgB.width || imgA.height !== imgB.height) {
    rows.push({ file, status: 'size', a: [imgA.width, imgA.height], b: [imgB.width, imgB.height] })
    continue
  }
  const out = new PNG({ width: imgA.width, height: imgA.height })
  let differing = 0
  for (let i = 0; i < imgA.data.length; i += 4) {
    if (imgA.data.readUInt32BE(i) !== imgB.data.readUInt32BE(i)) differing += 1
  }
  if (differing > 0) pixelmatch(imgA.data, imgB.data, out.data, imgA.width, imgA.height, { threshold: 0, includeAA: true })
  if (differing > 0) fs.writeFileSync(path.join(diffDir, file), PNG.sync.write(out))
  rows.push({ file, status: differing <= maxPixels ? 'same' : 'different', differing })
}
const failed = rows.filter(r => r.status !== 'same')
const summary = { event: 'parity.compare.done', a: args.a, b: args.b, images: rows.length, failed: failed.length, maxPixels, report: path.join(diffDir, 'report.json') }
fs.writeFileSync(path.join(diffDir, 'report.json'), JSON.stringify({ summary, rows }, null, 2))
console.log(JSON.stringify(summary))
for (const r of failed) console.log(JSON.stringify({ event: 'parity.compare.mismatch', ...r }))
process.exit(failed.length ? 1 : 0)
