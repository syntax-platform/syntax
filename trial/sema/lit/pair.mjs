// Side by side close ups from two sheets, top row = before, bottom row = after.
//   node trial/sema/lit/pair.mjs before.png after.png out.png zoom x,y,w,h [x,y,w,h ...]
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const { PNG } = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))('pngjs')
const [beforePath, afterPath, out, zoom, ...boxes] = process.argv.slice(2)
const sheets = [PNG.sync.read(readFileSync(beforePath)), PNG.sync.read(readFileSync(afterPath))], k = Number(zoom)
const rects = boxes.map(b => b.split(',').map(Number)), gap = 8
const W = rects.reduce((s, r) => s + r[2] * k + gap, gap), rowH = Math.max(...rects.map(r => r[3])) * k
const o = new PNG({ width: W, height: rowH * 2 + gap * 3 })
for (let i = 0; i < o.data.length; i += 4) { o.data[i] = o.data[i + 1] = o.data[i + 2] = 96; o.data[i + 3] = 255 }
sheets.forEach((a, row) => {
  let ox = gap
  for (const [x, y, w, h] of rects) {
    for (let j = 0; j < h * k; j++) for (let i = 0; i < w * k; i++) {
      const sx = x + Math.floor(i / k), sy = y + Math.floor(j / k)
      if (sx >= a.width || sy >= a.height) continue
      const s = (sy * a.width + sx) * 4, d = ((gap + row * (rowH + gap) + j) * W + ox + i) * 4
      for (let c = 0; c < 4; c++) o.data[d + c] = a.data[s + c]
    }
    ox += w * k + gap
  }
})
writeFileSync(out, PNG.sync.write(o))
console.log('wrote', out)
