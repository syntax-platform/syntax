import type { SyntaxHue } from '../../../src/site/pixelCards/palette'
import type { SceneId } from '../../../src/site/pixelCards/scenes'

/** The moment the still picture shows, so it starts to move from where it is. */
export const STILL_AT = 1.2

/** Course pictures come alive, one at a time, drawn by the app's own code, which is fetched for the first one. */
export function playing(links: Iterable<HTMLElement>) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  let on: HTMLElement | null = null

  async function play(link: HTMLElement) {
    if (on === link) return
    stop()
    on = link
    const [{ PixelStage }, { renderPixelScene }, { buildPixelPalette }] = await Promise.all([
      import('../../../src/site/pixelCards/stage'),
      import('../../../src/site/pixelCards/scenes'),
      import('../../../src/site/pixelCards/palette'),
    ])
    if (on !== link) return
    const stage = new PixelStage()
    const canvas = Object.assign(document.createElement('canvas'), { width: stage.w, height: stage.h })
    const ctx = canvas.getContext('2d')!
    const image = ctx.createImageData(stage.w, stage.h)
    const colours = buildPixelPalette(link.dataset.hue as SyntaxHue, document.documentElement.dataset.theme === 'dark')
    const from = performance.now()
    let last = 0
    const draw = (now: number) => {
      if (on !== link) return
      requestAnimationFrame(draw)
      // Thirty pictures a second is as smooth as pixels get.
      if (now - last < 32) return
      last = now
      renderPixelScene(stage, link.dataset.scene as SceneId, colours, STILL_AT + (now - from) / 1000)
      stage.blit(ctx, image)
    }
    draw(from + 33)
    link.querySelector('.tile')!.append(canvas)
  }

  function stop() {
    on?.querySelector('canvas')?.remove()
    on = null
  }

  if (matchMedia('(hover: hover)').matches) {
    for (const link of links) {
      link.addEventListener('pointerenter', () => void play(link))
      link.addEventListener('pointerleave', stop)
    }
    return
  }
  const middle = new IntersectionObserver(
    entries => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) void play(target as HTMLElement)
        else if (on === target) stop()
      }
    },
    { rootMargin: '-49% 0px -49% 0px' },
  )
  for (const link of links) middle.observe(link)
}
