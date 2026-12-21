// Pixelize-in arrival animation for Syntax MCP course pages.
// Stepped mosaic blocks (16px -> 8px -> 4px -> clear) dissolving into the crisp page.
// Respects prefers-reduced-motion (falls back to a gentle opacity crossfade).

export function runPixelizeIn(container, options = {}) {
  const {
    accent = '#1d55ee',
    surface = getComputedStyle(document.documentElement).getPropertyValue('--sx-bg').trim() || '#ffffff',
    tint = getComputedStyle(document.documentElement).getPropertyValue('--sx-tint-1').trim() || '#f4f5f7',
    durationMs = 760,
    onDone,
  } = options

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduced) {
    container.style.opacity = '0'
    container.style.transition = 'opacity 140ms ease-out'
    requestAnimationFrame(() => {
      container.style.opacity = '1'
      setTimeout(() => onDone?.(), 150)
    })
    return
  }

  let canvas = container.querySelector('.mc-pixel-canvas')
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.className = 'mc-pixel-canvas'
    container.appendChild(canvas)
  }

  const rect = container.getBoundingClientRect()
  const w = Math.max(1, Math.round(rect.width))
  const h = Math.max(1, Math.round(rect.height))
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Stepped pixel sizes: chunky retro-crisp Syntax pixels -> fine -> clear
  const stages = [
    { at: 0.0, size: 18, density: 0.96 },
    { at: 0.24, size: 12, density: 0.82 },
    { at: 0.5, size: 8, density: 0.56 },
    { at: 0.74, size: 4, density: 0.26 },
    { at: 0.92, size: 2, density: 0.08 },
    { at: 1.0, size: 2, density: 0.0 },
  ]

  // Deterministic pseudo-random per cell so the dissolve feels intentional, not noisy static.
  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
    return n - Math.floor(n)
  }

  const start = performance.now()
  let lastStage = -1

  function frame(now) {
    const t = Math.min(1, (now - start) / durationMs)
    let stageIdx = 0
    for (let i = 0; i < stages.length; i++) {
      if (t >= stages[i].at) stageIdx = i
    }
    const stage = stages[stageIdx]

    if (stageIdx !== lastStage) {
      lastStage = stageIdx
      const cols = Math.max(4, Math.ceil(w / stage.size))
      const rows = Math.max(4, Math.ceil(h / stage.size))
      canvas.width = cols
      canvas.height = rows
      ctx.clearRect(0, 0, cols, rows)

      if (stage.density > 0) {
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            // Diagonal wave sweep from top-left to bottom-right
            const diag = (x / cols + y / rows) * 0.5
            const threshold = stage.density + (diag - 0.5) * 0.45
            const r = hash(x, y)
            if (r < threshold) {
              ctx.fillStyle = r < threshold * 0.18 ? accent : r < threshold * 0.55 ? tint : surface
              ctx.globalAlpha = r < threshold * 0.18 ? 0.28 : 0.92
              ctx.fillRect(x, y, 1, 1)
            }
          }
        }
      }
    }

    if (t < 1) {
      requestAnimationFrame(frame)
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      canvas.remove()
      onDone?.()
    }
  }

  requestAnimationFrame(frame)
}
