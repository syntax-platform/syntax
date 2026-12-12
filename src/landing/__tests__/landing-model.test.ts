// The landing page and the changelog (plan/blueprints/landing.md): the pure parts.
import { describe, expect, it } from 'vitest'
import { workPage } from '@syntax-platform/course/work'
import { examples as tileExamples } from '@syntax-platform/course/parts/build-from-tiles/examples'
import { examples as keypadExamples } from '@syntax-platform/course/parts/keypad/examples'
import { groupByDay, latestChanges, readPulls, readTitle } from '../shared/changelogModel'
import { readRepos, readStars, formatStars } from '../shared/github'
import { LIFT_SCALE, fitOrbit, planetAngle, poseAt, stepSpin, IDLE_SPEED } from '../about/orbitMath'
import { WORKED_QUESTIONS } from '../about/workedQuestions'
import { SUBJECTS } from '../about/subjects'
import { helperPose, stepAt } from '../about/MakeCourse'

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
  it('names one step at a time as the page scrolls', () => {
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
})
