// The portal as an admin meets it, and as everyone else does.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { OverviewAnswer, PersonAnswer } from '../admin/contract'

const server = vi.hoisted(() => ({ answers: {} as Record<string, unknown>, calls: [] as [string, unknown][] }))
const said = vi.hoisted(() => ({ notify: vi.fn() }))
let uid = 0

vi.mock('../core/server', () => ({
  callServer: async (_method: string, path: string, body: unknown) => {
    const name = path.replace('/api/admin/', '')
    server.calls.push([name, body])
    const answer = server.answers[name]
    if (answer === undefined) return { ok: false, why: 'failed', status: 404, say: 'There is nothing here.' }
    return typeof answer === 'string' ? { ok: false, why: 'failed', status: 409, say: answer } : { ok: true, value: answer }
  },
}))
vi.mock('../account/accountState', () => ({ useAccountState: () => ({ settled: true, account: { uid: `user_${uid}`, displayName: 'Sam' } }) }))
vi.mock('../notice/notify', () => ({ notify: said.notify }))

import { AdminPage } from '../admin/AdminPage'
import { adminPlace } from '../admin/adminPath'
import { asksTo, didWhat, moved, since } from '../admin/adminWords'
import { ceilingOf } from '../admin/DayChart'

const overview: OverviewAnswer = {
  people: { total: 9, joined: { now: 2, before: 1 }, active: { now: 6, before: 4 }, today: 3, makers: 1, banned: 0 },
  lessons: { now: 5, before: 0 },
  courses: { published: 1, drafts: 0, made: { now: 1, before: 0 } },
  ai: { connected: 1, active: { now: 1, before: 0 }, apps: [{ name: 'Claude', people: 1 }] },
  waiting: { courses: 1, reports: 0, requests: 2 },
  days: [{ day: '2026-12-21', active: 1, joined: 0, lessons: 2 }, { day: '2026-12-22', active: 4, joined: 1, lessons: 0 }, { day: '2026-12-23', active: 3, joined: 1, lessons: 3 }],
  top: [{ courseId: 'c1', name: 'Charts', people: 4, lessons: 5 }],
  server: { databaseBytes: 11_000_000, memoryBytes: 200_000_000, upSeconds: 90_000, commit: 'abcdef123456' },
}
const maker: PersonAnswer = {
  person: { personId: 'p_maker', name: 'Ada', official: false, power: null, joinedAt: 1, lastSeenAt: null, bannedUntil: null, bannedForever: false, banReason: null, courses: 0, lessonsFinished: 0 },
  courses: [], connections: [], actions: [], days: [],
}

let wide = true
const onLeave = vi.fn()
const open = (path: string, onNavigate = vi.fn()) => {
  render(<AdminPage place={adminPlace(path)!} path={path} profileMenu={{}} onNavigate={onNavigate} onLeave={onLeave} notHere={<p data-testid="learners-app" />} />)
  return onNavigate
}
const nothing = { total: 0, items: [] }

beforeEach(() => {
  uid += 1
  server.calls = []
  server.answers = { who: { power: 'owner' }, overview, list_requests: nothing, find_courses: nothing, list_reports: nothing, list_actions: nothing }
  wide = true
  onLeave.mockReset()
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 900px)' && wide, addEventListener() {}, removeEventListener() {} }))
  said.notify.mockReset()
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

const request = { requestId: 'r1', askedAt: Date.now(), expiresAt: Date.now() + 1000, aiName: 'Claude', action: 'ban_person', targetName: 'Ada', input: { personId: 'p_maker', reason: 'Adverts' } }

describe('the admin portal', () => {
  it('is a place of its own, with a way out and no way in to itself', async () => {
    open('/admin')
    fireEvent.click(await screen.findByTestId('admin-leave'))
    expect(onLeave).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByTestId('profile-button'))
    expect(screen.getByTestId('profile-menu-profile')).toBeTruthy()
    expect(screen.queryByTestId('profile-menu-admin')).toBeNull()
  })

  it('opens the first of a list beside it, and only the list where there is no room', async () => {
    server.answers.find_people = { total: 1, items: [maker.person] }
    server.answers.read_person = maker
    open('/admin/people')
    expect(await screen.findByTestId('admin-ban')).toBeTruthy()
    expect(screen.getByTestId('admin-person').getAttribute('aria-current')).toBe('true')
    cleanup()
    wide = false
    open('/admin/people')
    expect(await screen.findByTestId('admin-person')).toBeTruthy()
    expect(screen.queryByTestId('admin-open')).toBeNull()
    cleanup()
    const go = open('/admin/people/p_maker')
    expect(await screen.findByTestId('admin-ban')).toBeTruthy()
    expect(screen.queryByTestId('admin-person')).toBeNull()
    fireEvent.click(screen.getByTestId('admin-leave'))
    expect(go).toHaveBeenCalledWith('/admin/people')
    expect(onLeave).not.toHaveBeenCalled()
  })

  it('leads from what is no longer waiting to what is', async () => {
    server.answers.list_requests = { total: 1, items: [request] }
    const go = open('/admin/inbox/course-gone')
    await waitFor(() => expect(go).toHaveBeenCalledWith('/admin/inbox/request-r1', { replace: true }))
  })

  it('is not there for somebody who does not run Syntax, and asks nothing more', async () => {
    server.answers = { who: { power: null } }
    open('/admin/people')
    expect(await screen.findByTestId('learners-app')).toBeTruthy()
    expect(server.calls.map(([name]) => name)).toEqual(['who'])
  })

  it('says how Syntax is doing and what waits', async () => {
    server.answers.list_requests = { total: 1, items: [request] }
    const go = open('/admin')
    fireEvent.click(await screen.findByTestId('admin-wait'))
    expect(go).toHaveBeenCalledWith('/admin/inbox/request-r1', { replace: false })
    expect(screen.getByTestId('admin-place-inbox').textContent).toContain('3 waiting')
    const chart = await screen.findByTestId('admin-chart')
    expect(chart.getAttribute('aria-valuetext')).toBe('Today so far, 3 people')
    fireEvent.keyDown(chart, { key: 'ArrowLeft' })
    expect(chart.getAttribute('aria-valuetext')).toContain('4 people')
    fireEvent.click(screen.getByTestId('admin-figure-lessons'))
    fireEvent.keyDown(chart, { key: 'End' })
    expect(chart.getAttribute('aria-valuetext')).toBe('Today so far, 3 lessons')
  })

  it('asks why before a ban, sends it once, and offers to undo it', async () => {
    server.answers.read_person = maker
    server.answers.ban_person = { done: true, actionId: 'a1', canUndo: true }
    server.answers.undo_action = { done: true, actionId: 'a2', canUndo: true }
    open('/admin/people/p_maker')
    fireEvent.click(await screen.findByTestId('admin-ban'))
    fireEvent.click(screen.getByTestId('admin-ask-do'))
    expect(screen.getByRole('alert').textContent).toBe('Say why first.')
    expect(server.calls.some(([name]) => name === 'ban_person')).toBe(false)
    fireEvent.change(screen.getByLabelText('Why'), { target: { value: 'Adverts' } })
    fireEvent.click(screen.getByTestId('admin-ask-do'))
    fireEvent.click(screen.getByTestId('admin-ask-do'))
    await waitFor(() => expect(said.notify).toHaveBeenCalled())
    expect(server.calls.filter(([name]) => name === 'ban_person')).toEqual([['ban_person', { personId: 'p_maker', reason: 'Adverts', days: 7 }]])
    said.notify.mock.calls[0]![1].action.onPress()
    await waitFor(() => expect(server.calls).toContainEqual(['undo_action', { actionId: 'a1' }]))
  })

  it('deletes an account only once the word is written', async () => {
    server.answers.read_person = maker
    server.answers.erase_person = { done: true, actionId: 'a1', canUndo: false }
    open('/admin/people/p_maker')
    fireEvent.click(await screen.findByTestId('admin-more'))
    fireEvent.click(screen.getByText('Delete Account'))
    fireEvent.change(screen.getByLabelText('Why'), { target: { value: 'They asked' } })
    fireEvent.click(screen.getByTestId('admin-ask-do'))
    expect(screen.getByRole('alert').textContent).toBe('Write delete first.')
    fireEvent.change(screen.getByTestId('admin-ask-write'), { target: { value: 'Delete' } })
    fireEvent.click(screen.getByTestId('admin-ask-do'))
    await waitFor(() => expect(server.calls).toContainEqual(['erase_person', { personId: 'p_maker', reason: 'They asked' }]))
  })

  it('shows an admin who is not an owner only what they may do', async () => {
    server.answers.who = { power: 'admin' }
    server.answers.read_person = maker
    open('/admin/people/p_maker')
    expect(await screen.findByTestId('admin-ban')).toBeTruthy()
    expect(screen.queryByTestId('admin-more')).toBeNull()
  })

  it('says why when the server refuses, and leaves the question open', async () => {
    server.answers.read_person = maker
    server.answers.ban_person = 'This account is already banned.'
    open('/admin/people/p_maker')
    fireEvent.click(await screen.findByTestId('admin-ban'))
    fireEvent.change(screen.getByLabelText('Why'), { target: { value: 'Adverts' } })
    fireEvent.click(screen.getByTestId('admin-ask-do'))
    await waitFor(() => expect(said.notify).toHaveBeenCalledWith('This account is already banned.', { tone: 'error' }))
    expect(within(screen.getByTestId('admin-ask')).getByLabelText('Why')).toBeTruthy()
  })

  it('keeps what was looked for, and how far the list was opened, on the way back', async () => {
    const people = Array.from({ length: 25 }, (_, at) => ({ ...maker.person, personId: `p_${at}`, name: `Ada ${at}` }))
    server.answers.find_people = { total: 60, items: people }
    open('/admin/people')
    fireEvent.click(await screen.findByText('Makers'))
    fireEvent.click(await screen.findByText('Show More'))
    await waitFor(() => expect(server.calls).toContainEqual(['find_people', { show: 'makers', limit: 25, offset: 25 }]))
    cleanup()
    server.calls = []
    open('/admin/people')
    await waitFor(() => expect(server.calls).toContainEqual(['find_people', { show: 'makers', limit: 25, offset: 25 }]))
  })

  it('agrees to what an AI asked for', async () => {
    Object.assign(server.answers, {
      list_requests: { total: 1, items: [request] }, read_person: maker, decide: { done: true, actionId: 'a1', canUndo: true },
    })
    open('/admin/inbox')
    expect((await screen.findByTestId('admin-request')).textContent).toContain('Ban Ada with no end')
    fireEvent.click(screen.getByText('Allow'))
    await waitFor(() => expect(server.calls).toContainEqual(['decide', { requestId: 'r1', agree: true }]))
  })
})

describe('its addresses and words', () => {
  it('knows its own addresses and no others', () => {
    expect(adminPlace('/admin')).toEqual({ tab: 'overview', id: null })
    expect(adminPlace('/admin/people/a%20b')).toEqual({ tab: 'people', id: 'a b' })
    for (const path of ['/admin/overview', '/admin/inbox/a/b', '/admin/nope', '/admin/record/1', '/admin/people/a/b', '/administrator', '/admin/people/%E0%A4%A']) expect(adminPlace(path)).toBeNull()
  })

  it('says things the way a person would', () => {
    expect(moved({ now: 3, before: 0 })).toBeNull()
    expect(moved({ now: 6, before: 4 })).toBe(50)
    expect(since(1_000, 30_000)).toBe('just now')
    expect(didWhat({ action: 'set_official', on: true, target: { kind: 'person', id: 'p', name: 'Ada' } })).toEqual({ before: 'gave', name: 'Ada', after: 'the official check' })
    expect(asksTo({ action: 'ban_person', input: { days: 30 }, targetName: 'Ada' })).toBe('Ban Ada for 30 days')
  })

  it('puts a round number over the tallest day', () => {
    expect([0, 4, 5, 46, 100, 101, 999].map(ceilingOf)).toEqual([4, 4, 5, 50, 100, 200, 1000])
  })
})
