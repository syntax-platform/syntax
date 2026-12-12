// The landing page and the changelog (plan/blueprints/landing.md): the pure parts.
import { describe, expect, it } from 'vitest'
import { workPage } from '@syntax-platform/course/work'
import { examples as tileExamples } from '@syntax-platform/course/parts/build-from-tiles/examples'
import { examples as keypadExamples } from '@syntax-platform/course/parts/keypad/examples'
import { countSince, groupByDay, latestChanges, readPulls, readTitle, weeklyCounts } from '../shared/changelogModel'
import { readRepos, readStars, formatStars } from '../shared/github'
import {
  FRONT_ANGLE,
  IDLE_SPEED,
  LIFT_SCALE,
  MAX_FLICK,
  dragTurn,
  fitOrbit,
  frontIndex,
  planetAngle,
  poseAt,
  settleTarget,
  smoothSpeed,
  springStep,
  stepSpin,
  turnToFront,
} from '../home/orbitMath'
import { WORKED_QUESTIONS } from '../home/workedQuestions'
import { SUBJECTS } from '../home/subjects'
import { HERO_TITLE } from '../home/HeroTitle'
import { STEP_STARTS, helperPose, playStep, stepAt } from '../make/CourseScene'

describe('changelog titles', () => {
  it('reads a conventional title as a plain line with a kind and an area', () => {
    expect(readTitle('fix(home): let Continue lead the page (#329)')).toEqual({
      kind: 'fixed',
      area: 'Home',
      text: 'Let Continue lead the page',
    })
    expect(readTitle('feat(sound): lesson tones for a right answer')).toMatchObject({ kind: 'new', area: 'Sound' })
    expect(readTitle('perf(canvas): send built scripts compressed')).toMatchObject({ kind: 'faster', area: 'Syntax Create' })
    expect(readTitle('docs(plan): record the decisions')).toMatchObject({ kind: 'behind' })
    expect(readTitle('chore: remove the old canvas fork')).toMatchObject({ kind: 'behind', area: null })
  })

  it('keeps a title that is not conventional, as a change for the better', () => {
    expect(readTitle('One capsule with sizes and glass overflow arrows')).toEqual({
      kind: 'better',
      area: null,
      text: 'One capsule with sizes and glass overflow arrows',
    })
  })

  it('names an unknown area by its own word', () => {
    expect(readTitle('fix(widgets): something').area).toBe('Widgets')
  })
})

describe('changelog days', () => {
  const pulls = [
    { number: 1, title: 'feat(home): one', url: 'https://github.com/a/b/pull/1', mergedAt: '2026-12-10T12:00:00Z' },
    { number: 3, title: 'test(site): three', url: 'https://github.com/a/b/pull/3', mergedAt: '2026-12-12T12:00:00Z' },
    { number: 2, title: 'fix(home): two', url: 'https://github.com/a/b/pull/2', mergedAt: '2026-12-12T14:00:00Z' },
  ]

  it('puts the newest day first and keeps work a learner never sees apart', () => {
    const days = groupByDay(pulls)
    expect(days.map(d => d.items.map(i => i.number))).toEqual([[2], [1]])
    expect(days[0]!.behind.map(i => i.number)).toEqual([3])
  })

  it('gives the landing page the newest changes a learner would notice', () => {
    expect(latestChanges(pulls, 5).map(i => i.number)).toEqual([2, 1])
  })

  it('reads only merged pull requests with GitHub links from the API', () => {
    const raw = [
      { number: 9, title: 'fix: a', html_url: 'https://github.com/a/b/pull/9', merged_at: '2026-12-12T00:00:00Z' },
      { number: 8, title: 'fix: closed, not merged', html_url: 'https://github.com/a/b/pull/8', merged_at: null },
      { number: 7, title: 'fix: elsewhere', html_url: 'https://example.com/7', merged_at: '2026-12-12T00:00:00Z' },
      'junk',
    ]
    expect(readPulls(raw).map(p => p.number)).toEqual([9])
    expect(readPulls({ message: 'API rate limit exceeded' })).toEqual([])
  })
})

describe('GitHub facts', () => {
  it('reads the star count, and nothing when it is missing', () => {
    expect(readStars({ stargazers_count: 42 })).toBe(42)
    expect(readStars({ message: 'Not Found' })).toBeNull()
    expect(formatStars(1234)).toBe('1.2k')
    expect(formatStars(980)).toBe('980')
  })

  it('lists public repositories with the main one first and leaves out forks and archives', () => {
    const repos = readRepos([
      { name: 'other', html_url: 'https://github.com/o/other', stargazers_count: 9 },
      { name: 'syntax', html_url: 'https://github.com/o/syntax', stargazers_count: 1 },
      { name: 'old', html_url: 'https://github.com/o/old', archived: true },
      { name: 'fork', html_url: 'https://github.com/o/fork', fork: true },
    ])
    expect(repos.map(r => r.name)).toEqual(['syntax', 'other'])
  })
})

describe('the orbit', () => {
  const stages: [number, number][] = [
    [560, 520],
    [358, 340],
    [1200, 560],
    [320, 340],
  ]

  it.each(stages)('keeps every planet whole, even a lifted one, on a %ix%i stage', (w, h) => {
    const fit = fitOrbit(w, h)
    for (let i = 0; i < 360; i += 5) {
      const angle = (i / 180) * Math.PI
      for (const lifted of [false, true]) {
        const pose = poseAt(angle, fit, lifted)
        const half = (fit.planet * pose.scale) / 2
        expect(Math.abs(pose.x) + half).toBeLessThanOrEqual(w / 2)
        expect(Math.abs(pose.y) + half).toBeLessThanOrEqual(h / 2)
      }
    }
  })

  it('leaves room around Sema: planets at the sides clear it', () => {
    const fit = fitOrbit(560, 520)
    const side = poseAt(0, fit)
    expect(side.x - (fit.planet * side.scale) / 2).toBeGreaterThan(fit.sema / 2)
  })

  it('brings a planet behind Sema forward when pointed at', () => {
    const fit = fitOrbit(560, 520)
    const behind = -Math.PI / 2
    expect(poseAt(behind, fit).layer).toBe('back')
    const lifted = poseAt(behind, fit, true)
    expect(lifted.layer).toBe('lifted')
    expect(lifted.scale).toBeCloseTo(LIFT_SCALE)
    expect(lifted.opacity).toBe(1)
  })

  it('spreads the planets evenly', () => {
    expect(planetAngle(1, 4, 0)).toBeCloseTo(Math.PI / 2)
  })

  it('keeps a drag going, then settles back to the idle turn', () => {
    let state = { turn: 0, speed: 6 }
    state = stepSpin(state.turn, state.speed, 16.67, IDLE_SPEED)
    expect(state.speed).toBeGreaterThan(5)
    for (let i = 0; i < 600; i += 1) state = stepSpin(state.turn, state.speed, 16.67, IDLE_SPEED)
    expect(state.speed).toBeCloseTo(IDLE_SPEED, 2)
  })

  const wrap = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)

  it('knows which planet is at the front', () => {
    const count = SUBJECTS.length
    for (let i = 0; i < count; i += 1) {
      const turn = turnToFront(i, count, 1.234)
      expect(frontIndex(count, turn)).toBe(i)
      expect(wrap(planetAngle(i, count, turn))).toBeCloseTo(FRONT_ANGLE)
    }
  })

  it('brings a chosen planet forward the short way round', () => {
    const count = SUBJECTS.length
    for (const start of [0, 1, 2.5, 4, 5.9]) {
      for (let i = 0; i < count; i += 1)
        expect(Math.abs(turnToFront(i, count, start) - start)).toBeLessThanOrEqual(Math.PI + 1e-9)
    }
  })

  it('settles a flick on a planet ahead of it, never turning back', () => {
    const count = SUBJECTS.length
    for (const start of [0.1, 0.9, 2, 3.3]) {
      const ahead = settleTarget(count, start, 2)
      expect(ahead).toBeGreaterThanOrEqual(start)
      const behind = settleTarget(count, start, -2)
      expect(behind).toBeLessThanOrEqual(start)
      expect(frontIndex(count, ahead)).toBe(frontIndex(count, ahead + 1e-6))
    }
  })

  it('lands a settling orbit on its target without going past it', () => {
    let state = { turn: 0, speed: 0.8 }
    const target = 0.6
    let furthest = 0
    for (let i = 0; i < 240; i += 1) {
      state = springStep(state.turn, state.speed, target, 16.67)
      furthest = Math.max(furthest, state.turn)
    }
    expect(state.turn).toBeCloseTo(target, 3)
    expect(furthest).toBeLessThanOrEqual(target + 1e-6)
  })

  it('smooths a drag so one jumpy move cannot fling the orbit', () => {
    const calm = smoothSpeed(1, 1, 16)
    const jumpy = smoothSpeed(1, 40, 16)
    expect(calm).toBeCloseTo(1)
    expect(jumpy).toBeLessThan(20)
    expect(jumpy).toBeGreaterThan(1)
  })

  it('keeps the planet under the pointer when the orbit is dragged', () => {
    const fit = fitOrbit(560, 520)
    for (const angle of [Math.PI / 2, 0.3, Math.PI - 0.4, -Math.PI / 2 + 0.2]) {
      const from = poseAt(angle, fit)
      const to = poseAt(angle + 0.2, fit)
      expect(dragTurn(from, to, fit)).toBeCloseTo(0.2, 5)
    }
  })

  it('moves the front planet the way the pointer goes', () => {
    const fit = fitOrbit(560, 520)
    const front = poseAt(Math.PI / 2, fit)
    const turn = dragTurn(front, { x: front.x + 20, y: front.y }, fit)
    const after = poseAt(Math.PI / 2 + turn, fit)
    expect(after.x).toBeGreaterThan(front.x)
  })

  it('still turns, and calmly, when dragged right next to Sema', () => {
    const fit = fitOrbit(560, 520)
    const turn = dragTurn({ x: 0, y: 2 }, { x: 10, y: 2 }, fit)
    expect(turn).toBeLessThan(0)
    expect(Math.abs(turn)).toBeLessThan(0.2)
  })

  it('caps a flick so one hard throw cannot spin the orbit wildly', () => {
    expect(MAX_FLICK).toBeGreaterThan(IDLE_SPEED)
    expect(MAX_FLICK).toBeLessThanOrEqual(12)
  })

  it('gives phones bigger planets for their size', () => {
    expect(fitOrbit(360, 360).planet / 360).toBeGreaterThan(fitOrbit(1000, 560).planet / 1000)
  })
})

describe('the headline', () => {
  it('reads as one sentence naming every subject', () => {
    expect(HERO_TITLE).toBe('Learn math, physics, data, logic and code by doing it.')
  })
})

describe('the questions on the landing page', () => {
  const sources = {
    brackets: ['build-from-tiles', tileExamples],
    signs: ['build-from-tiles', tileExamples],
    chart: ['build-from-tiles', tileExamples],
    words: ['build-from-tiles', tileExamples],
    distance: ['keypad', keypadExamples],
  } as const

  it.each(Object.keys(sources) as (keyof typeof sources)[])('plays %s exactly as the course core works it out', id => {
    const [kind, list] = sources[id]
    const example = list.find(e => e.id === id)
    expect(example).toBeDefined()
    const worked = workPage(kind, example!.input)
    expect(worked.ok).toBe(true)
    expect(WORKED_QUESTIONS[id]).toEqual(worked.ok ? worked.input : null)
  })

  it('gives every planet in the orbit a question', () => {
    for (const subject of SUBJECTS) expect(WORKED_QUESTIONS[subject.question]).toBeTruthy()
  })
})

describe('the course-making scene', () => {
  it('names one step at a time as it plays', () => {
    expect(stepAt(0)).toBe(0)
    expect(stepAt(0.3)).toBe(1)
    expect(stepAt(0.6)).toBe(2)
    expect(stepAt(1)).toBe(3)
  })

  it('has each helper Sema leave the answer and land on its own row', () => {
    for (const i of [0, 1, 2]) {
      expect(helperPose(i, 0.4).t).toBe(0)
      expect(helperPose(i, 0.9).t).toBe(1)
      expect(helperPose(i, 0.9).opacity).toBe(0)
    }
    expect(helperPose(1, 0.9).y).toBeGreaterThan(helperPose(0, 0.9).y)
  })

  it('jumps to a step from its button, finished when motion is reduced', () => {
    expect(playStep(2, false)).toBe(STEP_STARTS[2])
    expect(stepAt(playStep(2, true))).toBe(2)
    expect(playStep(3, true)).toBe(1)
    for (let i = 0; i < 4; i += 1) expect(stepAt(playStep(i, false))).toBe(i)
  })
})

describe('the Open Source numbers', () => {
  const day = 24 * 60 * 60 * 1000
  const now = Date.parse('2026-12-12T12:00:00Z')
  const at = (daysAgo: number, n: number) => ({
    number: n,
    title: 'fix: x',
    url: 'https://github.com/a/b/pull/1',
    mergedAt: new Date(now - daysAgo * day).toISOString(),
  })

  it('counts changes a week at a time, oldest first', () => {
    const pulls = [at(1, 1), at(2, 2), at(8, 3), at(80, 4)]
    expect(weeklyCounts(pulls, 4, now)).toEqual([0, 0, 1, 2])
  })

  it('leaves off weeks older than a cut-short list reaches', () => {
    const pulls = [at(1, 1), at(15, 2)]
    expect(weeklyCounts(pulls, 12, now, true)).toEqual([1, 0, 1])
  })

  it('counts the changes of the last month', () => {
    expect(countSince([at(1, 1), at(29, 2), at(31, 3)], 30, now)).toBe(2)
  })
})
