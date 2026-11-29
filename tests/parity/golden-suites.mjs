// Inputs and calls for the golden comparison. Every suite returns a list of cases, each
// { id, out }, where `out` is whatever the original code returned for that input. The inputs
// come from the original course data, so coverage grows with the course instead of by hand.

// Exact, JSON-safe copy of a value. Keeps -0, NaN, Infinity and undefined apart, records
// functions by name, and copies immediately so later mutation by the engine cannot leak in.
export function canon(value) {
  if (typeof value === 'number') {
    if (Object.is(value, -0) || !Number.isFinite(value)) return { $number: Object.is(value, -0) ? '-0' : String(value) }
    return value
  }
  if (value === undefined) return { $undefined: true }
  if (typeof value === 'function') return { $function: value.name }
  if (value === null || typeof value !== 'object') return value
  if (value instanceof Map) return { $map: [...value].map(canon) }
  if (value instanceof Set) return { $set: [...value].map(canon) }
  if (Array.isArray(value)) return value.map(canon)
  const out = {}
  for (const key of Object.keys(value)) out[key] = canon(value[key])
  return out
}

// Deterministic generator so the 1,000 random answer strings are the same on every run.
function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Inputs a learner can type that must be rejected as badly formed, not graded as wrong.
const FORMAT_ERRORS = [
  '', ' ', 'abc', '(', ')', '((1,2)', '1//2', '--3', 'y=', '=5', 'x^2+', '(1,2,3)', '√', 'sqrt(',
  '1..2', '∞', 'NaN', '½', 'y = 2x +', '(,)',
]

function generatedAnswers(count) {
  const rand = mulberry32(0x5eed)
  const pick = list => list[Math.floor(rand() * list.length)]
  const int = () => Math.floor(rand() * 21) - 10
  const num = () => pick([
    () => String(int()),
    () => `${int()}/${pick([2, 3, 4, 5, 7])}`,
    () => (int() / 4).toString(),
    () => `−${Math.abs(int())}`,
    () => `√${Math.abs(int())}`,
    () => `${int()}√${pick([2, 3, 5])}`,
    () => 'undefined',
  ])()
  const tokens = ['0', '1', '2', '3', '7', '-', '−', '+', '/', '.', ' ', '(', ')', ',', 'x', 'y', '=', '^2', '²', '√', 'sqrt(', 'π']
  const shapes = [
    num,
    () => `(${num()}, ${num()})`,
    () => `(${num()},${num()})`,
    () => `${num()}, ${num()}`,
    () => `y = ${num()}x + ${num()}`,
    () => `y=${num()}x${pick(['+', '-', '−'])}${Math.abs(int())}`,
    () => `${int()}x + ${int()}y + ${int()} = 0`,
    () => `x = ${num()}`,
    () => `y = ${num()}`,
    () => `x^2 + y^2 = ${Math.abs(int())}`,
    () => `x² + y² = ${num()}`,
    () => Array.from({ length: 1 + Math.floor(rand() * 10) }, () => pick(tokens)).join(''),
  ]
  return Array.from({ length: count }, () => pick(shapes)())
}

// Strings derived from what the author marked as right and as common mistakes.
function answersFor(spec) {
  const out = [spec.display]
  if (spec.kind === 'number') {
    out.push(String(spec.expected))
    for (const m of spec.commonMistakes ?? []) out.push(String(m.value))
  } else if (spec.kind === 'point') {
    const [x, y] = spec.expected
    out.push(`(${x}, ${y})`, `(${x},${y})`, `${x}, ${y}`, `(${y}, ${x})`)
    for (const m of spec.commonMistakes ?? []) out.push(`(${m.value[0]}, ${m.value[1]})`)
  } else if (spec.kind === 'line') {
    const { a, b, c } = spec.expected
    out.push(`${a}x + ${b}y + ${c} = 0`)
    if (b !== 0) out.push(`y = ${-a / b}x + ${-c / b}`, `y = ${a / b}x + ${c / b}`)
    else out.push(`x = ${-c / a}`)
  } else if (spec.kind === 'circle') {
    const r = spec.expectedRadius
    out.push(`x^2 + y^2 = ${r * r}`, `x² + y² = ${r * r}`, `x^2 + y^2 = ${r}`)
  } else if (spec.kind === 'choice') {
    for (const o of spec.options) out.push(o.id, o.label)
  }
  return out
}

// Walks course data and calls `visit(value, path)` for every object.
function walk(value, path, visit) {
  if (!value || typeof value !== 'object') return
  visit(value, path)
  for (const [key, child] of Object.entries(value)) walk(child, `${path}.${key}`, visit)
}

export function buildCorpus(data) {
  const lessons = [
    ...data.UNIT2_LESSONS.map((lesson, i) => ({ lesson, path: `UNIT2_LESSONS[${i}]` })),
    ...data.CATCHUP_LESSONS.map((lesson, i) => ({ lesson, path: `CATCHUP_LESSONS[${i}]` })),
  ]
  const scenes = []
  const answers = []
  const pages = []
  for (const { lesson, path } of lessons) {
    walk(lesson, lesson.id, (obj, p) => {
      for (const key of ['scene', 'solvedScene', 'preScene']) {
        if (obj[key] && typeof obj[key] === 'object') scenes.push({ id: `${p}.${key}`, scene: obj[key] })
      }
      for (const key of ['answer']) {
        if (obj[key] && typeof obj[key] === 'object' && typeof obj[key].kind === 'string') {
          answers.push({ id: `${p}.${key}`, spec: obj[key] })
        }
      }
    })
    for (const [listName, isCheck] of [['pages', false], ['checks', true]]) {
      const list = lesson[listName] ?? []
      list.forEach((page, index) => pages.push({ id: `${lesson.id}.${listName}[${index}]`, lesson, page, index, total: list.length, isCheck }))
    }
    if (!Array.isArray(lesson.pages)) throw new Error(`${path} has no pages array.`)
  }
  return { lessons: lessons.length, scenes, answers, pages, generated: generatedAnswers(1000) }
}

// Viewports hold conversion functions; record them by their results on fixed probes.
function viewportOut(vp, scene) {
  const probes = [vp.bounds.xMin, vp.bounds.xMax, vp.bounds.yMin, vp.bounds.yMax, 0, 1, -1, 2.5, -7.25]
  for (const p of scene.points ?? []) probes.push(p.x, p.y)
  const out = {}
  for (const [key, value] of Object.entries(vp)) {
    out[key] = typeof value === 'function' ? probes.map(value) : value
  }
  return out
}

export const SUITES = {
  mathParser({ mathParser: m }, corpus) {
    const cases = []
    const kinds = ['number', 'point', 'line', 'circle']
    for (const { id, spec } of corpus.answers) {
      const inputs = [...answersFor(spec), ...FORMAT_ERRORS, ...corpus.generated]
      cases.push({ id, out: inputs.map(raw => m.gradeAnswer(raw, spec)) })
    }
    corpus.generated.concat(FORMAT_ERRORS).forEach((raw, i) => {
      cases.push({
        id: `parse[${i}] ${JSON.stringify(raw)}`,
        out: {
          number: m.parseNumberExpr(raw),
          point: m.parsePointExpr(raw),
          line: m.parseLineExpr(raw),
          circle: m.parseCircleExpr(raw),
          preview: m.formatMathPreview(raw),
          ghost: kinds.map(kind => m.parseGhostGeometry(raw, kind)),
        },
      })
    })
    return cases
  },

  geometry({ geometry: g }, corpus) {
    return corpus.scenes.map(({ id, scene }) => {
      const bounds = g.computeBounds(scene)
      const modes = {}
      for (const mode of ['display', 'interactive']) {
        const vp = g.buildViewport(scene, mode)
        const cx = (bounds.xMin + bounds.xMax) / 2
        const cy = (bounds.yMin + bounds.yMax) / 2
        const free = { id: 'probe', x: cx, y: cy }
        // The three branches of computeSnapLattice: explicit samples (some outside the view),
        // a constraint callback (the shortest-distance exploration's line, and y = x), a grid.
        const sampled = { ...free, snapSamples: [[bounds.xMin - 1, cy], [cx, cy], [bounds.xMax, bounds.yMax], [bounds.xMax + 0.5, bounds.yMin], [0, 0]] }
        const onLine = { ...free, constrain: (x, y) => { const t = Math.max(0.5, Math.min(6, (x + 2 * (y + 10)) / 5)); const k = Math.round(t * 2) / 2; return [k, 2 * k - 10] } }
        const diagonal = { ...free, constrain: x => [Math.round(x * 2) / 2, Math.round(x * 2) / 2] }
        modes[mode] = {
          viewport: viewportOut(vp, scene),
          cadence: g.computeAxisCadence(vp),
          snap: [null, 0.5, 1, 0].map(step => g.computeSnapLattice(vp, free, step)),
          snapSamples: g.computeSnapLattice(vp, sampled, 1),
          snapConstrained: [onLine, diagonal].map(h => g.computeSnapLattice(vp, h, null)),
        }
      }
      return {
        id,
        out: {
          bounds,
          modes,
          clipped: (scene.lines ?? []).map(line => g.clipLineToBounds(line, bounds)),
          pointLabels: (scene.points ?? []).map(p => g.fmtCoord(p.x, p.y)),
        },
      }
    })
  },

  labelLayout({ geometry: g, labelLayout: l }, corpus) {
    return corpus.scenes.map(({ id, scene }) => ({
      id,
      out: ['display', 'interactive'].map(mode => l.computeLabelLayout(scene, g.buildViewport(scene, mode), mode)),
    }))
  },

  pageRules({ pageRules: r }, corpus) {
    return corpus.pages.map(({ id, page, isCheck }) => ({
      id,
      out: {
        pen: r.isPenEnabledForPage(page, isCheck),
        classification: r.classifyLessonPage(page, isCheck),
        lessonQuestion: r.isLessonQuestionPage(page, isCheck),
      },
    }))
  },

  worksheet({ worksheet: w }, corpus) {
    return corpus.pages.map(({ id, lesson, page, index, total, isCheck }) => ({
      id,
      out: {
        paper: w.pickQuestionPaperStyle(page),
        specs: [false, true].map(plan => w.buildWorksheetSpec(lesson, page, index, total, isCheck, plan)),
        heights: [-50, 0, 120, 99999].map(w.clampExtraHeight),
      },
    }))
  },

  // Sema's engine sampled on a fixed clock: every state, then every shape and expression,
  // then a scripted session with mid-morph changes and cursor tracking.
  sema({ sema: s }) {
    const cases = []
    const R = 100
    const frame = (engine, t) => canon(engine.sample(t))
    const times = Array.from({ length: 91 }, (_, i) => i / 30)
    for (const { id } of s.SEMA_ANIMATIONS) {
      const engine = new s.BotEngine(R)
      engine.setState(id, 0)
      cases.push({ id: `state:${id}`, out: times.map(t => frame(engine, t)) })
    }
    for (const { id: shape } of s.SEMA_SHAPES) {
      for (const { id: expression } of s.SEMA_EXPRESSIONS) {
        const engine = new s.BotEngine(R, 'idle', s.resolveShapeRadii(shape), s.resolveExpression(expression))
        cases.push({ id: `look:${shape}:${expression}`, out: [0, 0.5, 1.25].map(t => frame(engine, t)) })
      }
    }
    for (const { id: tail } of s.SEMA_TAILS) {
      const engine = new s.BotEngine(R)
      engine.setTail(s.resolveTailProfile(tail), 0.1)
      const out = times.map(t => {
        const f = engine.sample(t)
        const p = f.pose3d
        const tailPath = s.projectSemicolonTail3D(f.semicolon.from, f.semicolon.to, f.semicolon.morphT, p.yaw, p.pitch, p.roll, p.rot, p.offX, p.offY, p.sx, p.sy, 1, 0)
        return canon({ semicolon: f.semicolon, tail: tailPath })
      })
      cases.push({ id: `tail:${tail}`, out })
    }
    const engine = new s.BotEngine(R)
    const script = [
      [0.2, e => e.setState('thinking', 0.2)],
      [0.35, e => e.setState('notify', 0.35)],
      [0.5, e => e.setExpression(s.resolveExpression('happy'), 0.5)],
      [0.7, e => e.setShape(s.resolveShapeRadii('droplet'), 0.7)],
      [0.9, e => e.setLook({ yaw: 30, pitch: -12, mix: 0.8, spin: 0, wander: 0.12 }, 0.9)],
      [1.1, e => e.setLook({ yaw: -25, pitch: 10, mix: 0.8, spin: 0, wander: 0.12 }, 1.1)],
      [1.4, e => e.setLook(null, 1.4)],
      [1.6, e => e.setState('checkbox', 1.6)],
      [2.2, e => e.reset('idle', 2.2)],
    ]
    const out = []
    for (let i = 0; i <= 90; i++) {
      const t = i / 30
      for (const [at, act] of script) if (at > (i - 1) / 30 + 1e-9 && at <= t + 1e-9) act(engine)
      out.push(frame(engine, t))
    }
    cases.push({ id: 'session', out })
    return cases
  },
}
