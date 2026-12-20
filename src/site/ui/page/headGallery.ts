// TRIAL only: a sheet of the head art and icons beside real course covers. Never kept.
import { buildPixelPalette } from '../../pixelCards/palette'
import { renderPixelScene, type SceneId } from '../../pixelCards/scenes'
import { PixelStage } from '../../pixelCards/stage'
import { HEAD_HUE, ICON_SIZE, renderHeadIcon, renderHeadScene, type HeadScene, type HeadVersion } from './headScenes'

const q = new URLSearchParams(location.search)
const dark = q.get('dark') === '1'
const only = q.get('scene') as HeadScene | null
const W = Number(q.get('w') ?? 1000)
const H = Number(q.get('h') ?? 176)
const px = H >= 150 ? 3 : 2
const focus = Number(q.get('focus') ?? 0.55)
if (dark) document.body.classList.add('dark')
const root = document.getElementById('root')!

function canvas(stage: PixelStage, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = stage.w
  c.height = stage.h
  c.style.width = `${stage.w * scale}px`
  c.style.height = `${stage.h * scale}px`
  const ctx = c.getContext('2d')!
  stage.blit(ctx, ctx.createImageData(stage.w, stage.h))
  return c
}

const covers: Record<HeadScene, SceneId> = { library: 'patterns-in-sound', settings: 'boolean-circuits', news: 'springs-and-pendulums' }
for (const scene of ['library', 'settings', 'news'] as HeadScene[]) {
  if (only && only !== scene) continue
  for (const v of (scene === 'news' ? ['a', 'b', 'c'] : ['a', 'b']) as HeadVersion[]) {
    const h3 = document.createElement('h3')
    h3.textContent = `${scene} ${v.toUpperCase()}`
    root.append(h3)
    const row = document.createElement('div')
    row.className = 'row'
    const st = new PixelStage(Math.ceil(W / px), Math.ceil(H / px))
    renderHeadScene(st, scene, dark, v, { focus, quietLeft: false, clear: Number(q.get('clear') ?? 0) })
    row.append(canvas(st, px))
    const cov = new PixelStage(96, 72)
    renderPixelScene(cov, covers[scene], buildPixelPalette(HEAD_HUE[scene] === 'violet' ? 'violet' : HEAD_HUE[scene], dark), 0)
    row.append(canvas(cov, H / 72))
    for (const room of [true, false]) {
      const ic = new PixelStage(ICON_SIZE, ICON_SIZE)
      renderHeadIcon(ic, scene, dark, v, room)
      const wrap = document.createElement('div')
      wrap.className = 'ic'
      const c = canvas(ic, 4)
      if (!room) c.style.background = dark ? '#2a2540' : '#ece8fb'
      wrap.append(c)
      row.append(wrap)
    }
    root.append(row)
  }
}
