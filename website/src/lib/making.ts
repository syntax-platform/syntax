import type { SyntaxHue } from '../../../src/site/pixelCards/palette'
import type { SceneId } from '../../../src/site/pixelCards/scenes'
import { STILL_AT } from './playing'

interface Ask {
  word: string
  scene: SceneId
  hue: SyntaxHue
}

/** Seconds a course takes to be built, from its foot up. */
const BUILD = 1.1

/** Another word is another course: the new picture is built over the old one, pixel by pixel. It moves only while it is seen. */
export function making(made: HTMLElement, button: HTMLButtonElement) {
  const asks: Ask[] = JSON.parse(made.dataset.asks!)
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  let now = 0
  let old: Uint8ClampedArray | null = null
  let since = 0
  let frame = 0
  let seen = false
  let draw: ((time: number) => void) | null = null

  async function ready() {
    const [{ bayer, PixelStage }, { renderPixelScene }, { buildPixelPalette }] = await Promise.all([
      import('../../../src/site/pixelCards/stage'),
      import('../../../src/site/pixelCards/scenes'),
      import('../../../src/site/pixelCards/palette'),
    ])
    const stage = new PixelStage()
    const { w, h } = stage
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const ctx = canvas.getContext('2d')!
    const image = ctx.createImageData(w, h)
    made.append(canvas)
    draw = time => {
      const { scene, hue } = asks[now]!
      const age = (time - since) / 1000
      renderPixelScene(stage, scene, buildPixelPalette(hue, document.documentElement.dataset.theme === 'dark'), calm.matches ? STILL_AT : STILL_AT + age)
      stage.blit(ctx, image)
      if (old && !calm.matches && age < BUILD) {
        const built = (age / BUILD) * 1.35
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            if (built > 1 - y / h + bayer(x, y) * 0.35) continue
            const at = (y * w + x) * 4
            for (let i = at; i < at + 4; i++) image.data[i] = old[i]!
          }
        ctx.putImageData(image, 0, 0)
      }
    }
    since = performance.now()
    go()
  }

  let last = 0
  function go() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(function step(time) {
      if (!seen || !draw) return
      if (time - last > 32) {
        last = time
        draw(time)
      }
      if (!calm.matches) frame = requestAnimationFrame(step)
    })
  }

  button.addEventListener('click', () => {
    const canvas = made.querySelector('canvas')
    old = canvas?.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data ?? null
    now = (now + 1) % asks.length
    since = performance.now()
    last = 0
    const word = document.createElement('span')
    word.textContent = asks[now]!.word
    button.replaceChildren(word)
    if (!calm.matches) word.animate([{ transform: 'translateY(0.6em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)' })
    go()
  })

  let asked = false
  new IntersectionObserver(([entry]) => {
    seen = entry!.isIntersecting
    if (!seen) return
    if (!asked) {
      asked = true
      void ready()
    } else go()
  }, { rootMargin: '100px' }).observe(made)
}
