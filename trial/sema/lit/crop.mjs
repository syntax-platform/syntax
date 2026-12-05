// Close ups from a sheet: node trial/sema/lit/crop.mjs in.png out.png zoom x,y,w,h [x,y,w,h ...]
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const { PNG } = createRequire(resolve(process.env.SEMA_TOOLS ?? 'package.json'))('pngjs')
const [src, out, zoom, ...boxes] = process.argv.slice(2)
const a = PNG.sync.read(readFileSync(src)), k = Number(zoom)
const rects = boxes.map(b => b.split(',').map(Number))
const W = rects.reduce((s, r) => s + r[2] * k + 6, 0), H = Math.max(...rects.map(r => r[3])) * k
const o = new PNG({ width: W, height: H })
o.data.fill(128)
let ox = 0
for (const [x, y, w, h] of rects) {
  for (let j = 0; j < h * k; j++) for (let i = 0; i < w * k; i++) {
    const s = ((y + Math.floor(j / k)) * a.width + x + Math.floor(i / k)) * 4, d = (j * W + ox + i) * 4
    for (let c = 0; c < 4; c++) o.data[d + c] = a.data[s + c]
  }
  ox += w * k + 6
}
writeFileSync(out, PNG.sync.write(o))
