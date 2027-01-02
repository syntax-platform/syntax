import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Result } from '../ai/types'
import type { MakerProfileData } from '../create/space/createClient'
import { forgetContributorsForTest } from './contributors'
import { MakerName } from './MakerName'
import { MakerWindow } from './MakerWindow'
import { builder, closePerson, makerPerson, type Person } from './person'
import { forgetProfilesForTest } from './profile'

const [list, call] = vi.hoisted(() => [vi.fn(), vi.fn()])
vi.mock('../core/server', async real => ({ ...(await real<object>()), callServer: call, serverUrl: () => 'here' }))
vi.mock('../create/space/createClient', async real => ({ ...(await real<object>()), listMakerPublishedCourses: list, subscribeMadeCourses: () => () => {} }))

const ada = makerPerson({ id: 'ada', name: 'Ada', official: false })
const course = (id: string, subject: string) => ({ id, name: `About ${id}`, subject, lessons: 3, description: '', number: 1, publishedAt: 1 })
const answer = (value: unknown) => list.mockResolvedValue(value as Result<MakerProfileData>)
const went = vi.fn()

async function press(person: Person) {
  render(<><MakerName person={person} /><MakerWindow onNavigate={went} /></>)
  await act(async () => { fireEvent.click(screen.getByTestId('maker-name')) })
}

beforeEach(() => { forgetProfilesForTest(); forgetContributorsForTest(); call.mockReset(); call.mockResolvedValue({ ok: true, value: { contributors: [] } }); list.mockReset(); went.mockReset() })
afterEach(() => { act(closePerson); cleanup() })

it('opens at once with the name that was pressed, before anything has come', async () => {
  list.mockReturnValue(new Promise(() => {}))
  await press(ada)
  expect(screen.getByTestId('maker-profile').textContent).toContain('Ada')
  expect(screen.getByTestId('maker-name').getAttribute('href')).toBe('/maker/ada')
})

it('shows what they published, and only one subject once its planet is pressed', async () => {
  answer({ ok: true, value: { maker: { id: 'ada', name: 'Ada', official: false }, courses: [course('waves', 'Physics'), course('cells', 'Biology')] } })
  await press(ada)
  await waitFor(() => expect(screen.getAllByTestId('maker-course')).toHaveLength(2))
  expect(screen.getByTestId('maker-numbers').textContent).toBe('Courses2Lessons6Subjects2')
  const planet = document.querySelectorAll<HTMLElement>('.sx-maker .sx-orbit-planet-btn')[0]!
  fireEvent.click(planet)
  expect(screen.getAllByTestId('maker-course')).toHaveLength(1)
  fireEvent.click(screen.getByTestId('maker-all-subjects'))
  expect(screen.getAllByTestId('maker-course')).toHaveLength(2)
  fireEvent.click(screen.getByTestId('maker-whole'))
  expect(went).toHaveBeenCalledWith('/maker/ada')
})

it('says so when there is nobody, nothing, or no answer, and asks again', async () => {
  answer({ ok: false, missing: true, say: 'No.' })
  await press(ada)
  expect(await screen.findByTestId('maker-missing')).toBeTruthy()
  expect(screen.queryByTestId('maker-whole')).toBeNull()
  act(closePerson); cleanup(); forgetProfilesForTest()

  answer({ ok: true, value: { maker: { id: 'ada', name: 'Ada', official: false }, courses: [] } })
  await press(ada)
  expect((await screen.findByTestId('maker-empty')).textContent).toBe('Ada has not published a course yet.')
  act(closePerson); cleanup(); forgetProfilesForTest()

  answer({ ok: false, say: 'The server is resting.' })
  await press(ada)
  expect(await screen.findByText('The server is resting.')).toBeTruthy()
  answer({ ok: true, value: { maker: { id: 'ada', name: 'Ada', official: false }, courses: [course('waves', 'Physics')] } })
  fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
  expect(await screen.findByTestId('maker-course')).toBeTruthy()
})

it('shows a name with no account plainly, with nobody\'s face, their updates and the courses of Syntax', async () => {
  answer({ ok: true, value: { maker: { id: 'syntax', name: 'Syntax', official: true }, courses: [course('clocks', 'Maths')] } })
  await press(builder('jacubDev'))
  expect(screen.getByTestId('maker-name').textContent).toBe('jacubDev')
  expect(screen.getByTestId('unknown-picture')).toBeTruthy()
  expect(screen.queryByTestId('contributor-tag')).toBeNull()
  expect(screen.getAllByTestId('maker-update').length).toBeGreaterThan(0)
  expect(screen.getByTestId('maker-github').getAttribute('href')).toBe('https://github.com/jacubDev')
  expect(screen.getAllByTestId('maker-course')).toHaveLength(1)
  expect(list).toHaveBeenCalledWith('syntax')
})

it('gives a name on GitHub its @ and opens the account that is theirs, with the tag', async () => {
  call.mockResolvedValue({ ok: true, value: { contributors: [{ github: 'JacubDev', maker: { id: 'ada', name: 'Ada', official: false } }] } })
  answer({ ok: true, value: { maker: { id: 'ada', name: 'Ada', official: false, github: 'JacubDev' }, courses: [] } })
  render(<><MakerName person={builder('jacubDev')} /><MakerWindow onNavigate={went} /></>)
  const name = await screen.findByText('@jacubDev')
  expect(screen.getByTestId('maker-name').getAttribute('href')).toBe('/maker/ada')
  await act(async () => { fireEvent.click(name) })
  expect(document.querySelector('.sx-maker-title')?.textContent).toBe('Ada')
  expect(screen.getByTestId('contributor-tag').textContent).toBe('GitHub Contributor')
  expect(screen.getAllByTestId('maker-update').length).toBeGreaterThan(0)
  expect(screen.queryByTestId('maker-empty')).toBeNull()
  expect(screen.queryByTestId('unknown-picture')).toBeNull()
})

it('asks again with the next name when nobody answered', async () => {
  call.mockResolvedValue({ ok: false, why: 'offline', say: 'No.' })
  const { unmount } = render(<MakerName person={builder('jacubDev')} />)
  await waitFor(() => expect(call).toHaveBeenCalledTimes(1))
  expect(screen.getByTestId('maker-name').textContent).toBe('jacubDev')
  unmount()
  await act(async () => {})
  render(<MakerName person={builder('jacubDev')} />)
  await waitFor(() => expect(call).toHaveBeenCalledTimes(2))
})
