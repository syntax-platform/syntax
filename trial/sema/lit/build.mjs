// Run from the Syntax checkout: node trial/sema/lit/build.mjs
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const { build } = createRequire(resolve('package.json'))('esbuild')

// Adds one read only report at the end of the original tick. The source on disk stays byte identical.
// `calm` is a second sample of the same instant with the leftover gaze wander removed. While a gaze
// target is set the original keeps 12% of the wander on, which is right for the smooth SVG and is the
// source of the pixel jitter; a free roaming Sema (no target, full wander) keeps its motion. The look
// is put back before returning, and sample() changes no engine state, so the rig is unaffected.
const hook = `
      const semaReport = (window as any).__semaFrame
      let calm = f
      if (semaReport) {
        const eng = engine as any, look = eng.look, from = eng.lookPrev
        const ease = (l: any) => ({ ...l, wander: Math.max(0, (l.wander - 0.12) / 0.88) })
        eng.look = ease(look); eng.lookPrev = ease(from)
        calm = engine.sample(clock)
        eng.look = look; eng.lookPrev = from
      }
      semaReport?.({ f, calm, clock, dt, headX, headY, angle: (pullAngleDeg * Math.PI) / 180, stretch: stretchAmt > 0.002 ? stretchX : 1,
        pokeX: pokeSx, pokeY: pokeSy, expr: nextExprKey, dragging: p.dragging && livePullMag > 1, reacting: !!p.overrideReaction,
        speak: beh.speakBounce ? speakLevelRef.current : 0,
        tail: { t: clock, yaw: p.tailYaw, pitch: p.tailPitch, roll: p.tailRoll, rot: p.tailBodyRot, x: p.tailX, y: p.tailY,
          sx: p.tailSx, sy: p.tailSy, scale: p.tailScale, alpha: p.tailAlpha } })
    }

    tick(lastTs)`
const observe = {
  name: 'observe-sema',
  setup(b) {
    b.onLoad({ filter: /mascot[\\/]Sema\.tsx$/ }, async ({ path }) => {
      const parts = (await readFile(path, 'utf8')).split(/\n    \}\r?\n\r?\n    tick\(lastTs\)/)
      if (parts.length !== 2) throw new Error('The original tick changed. Update the hook anchor in build.mjs.')
      return { contents: parts.join(hook), loader: 'tsx' }
    })
  },
}
const out = await build({
  entryPoints: [fileURLToPath(new URL('./study.tsx', import.meta.url))],
  nodePaths: [resolve('node_modules')],
  bundle: true, write: false, outdir: 'out', format: 'iife', jsx: 'automatic', minify: true,
  plugins: [observe],
  define: { 'process.env.NODE_ENV': '"production"' },
})
const file = ext => out.outputFiles.find(f => f.path.endsWith(ext))?.text ?? ''
const html = (await readFile(new URL('./template.html', import.meta.url), 'utf8'))
  .replace('{{css}}', () => file('.css'))
  .replace('{{script}}', () => file('.js').replaceAll('</script', '<\\/script'))
await writeFile(new URL('./sema-lit.html', import.meta.url), html)
console.log('built', Math.round(html.length / 1024) + ' KiB')
