// The way to the admin portal, which is a program of its own: who finds it, and what Syntax gives it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const server = vi.hoisted(() => ({ power: 'owner' as string | null | 'fail', calls: [] as string[] }))
const portal = vi.hoisted(() => ({ fetch: vi.fn(), open: vi.fn(), show: vi.fn(), close: vi.fn() }))
let uid = 0

vi.mock('../core/server', () => ({
  serverUrl: () => 'https://api.example',
  callServer: async (_method: string, path: string) => {
    server.calls.push(path)
    if (path !== '/api/admin/who') return { ok: false, why: 'failed', status: 409, say: 'No.' }
    if (server.power === 'fail') return { ok: false, why: 'failed', status: 503, say: 'No.' }
    return { ok: true, value: { power: server.power } }
  },
}))
vi.mock('../account/accountState', () => ({ useAccountState: () => ({ settled: true, account: { uid: `user_${uid}`, displayName: 'Sam' } }) }))
vi.mock('../admin/portal', () => ({ fetchPortal: portal.fetch }))

import { AdminPage } from '../admin/AdminPage'
import type { PortalHost } from '../admin/portal'
import { AdminTab } from '../admin/AdminTab'
import { inAdmin, parseSiteRoute, profileTabOf } from '../frame/routeState'

const page = (path: string, on: { onNavigate?: () => void; onLeave?: () => void } = {}) =>
  <AdminPage path={path} onNavigate={on.onNavigate ?? vi.fn()} onLeave={on.onLeave ?? vi.fn()} notHere={<p data-testid="learners-app" />} />

beforeEach(() => {
  uid += 1
  server.power = 'owner'
  server.calls = []
  for (const mock of Object.values(portal)) mock.mockReset()
  portal.open.mockReturnValue({ show: portal.show, close: portal.close })
  portal.fetch.mockResolvedValue({ open: portal.open })
})
afterEach(cleanup)

describe('the way to the admin portal', () => {
  it('says there is nothing here to everyone who does not run Syntax, and does not ask for the portal', async () => {
    server.power = null
    render(page('/admin'))
    expect(await screen.findByTestId('learners-app')).toBeTruthy()
    expect(portal.fetch).not.toHaveBeenCalled()
  })

  it('says there is nothing here when the ask fails, and asks again the next time', async () => {
    server.power = 'fail'
    render(page('/admin'))
    expect(await screen.findByTestId('learners-app', undefined, { timeout: 3000 })).toBeTruthy()
    expect(portal.fetch).not.toHaveBeenCalled()
    cleanup()
    server.power = 'owner'
    render(page('/admin'))
    await waitFor(() => expect(portal.fetch).toHaveBeenCalled())
  })

  it('opens it once, tells it where it is, and closes it', async () => {
    const onLeave = vi.fn()
    const shown = render(page('/admin/people', { onLeave }))
    await waitFor(() => expect(portal.open).toHaveBeenCalledOnce())
    const host = portal.open.mock.calls[0]![1] as PortalHost
    expect(host).toMatchObject({ power: 'owner', path: '/admin/people', mcpUrl: 'https://api.example/mcp/admin', person: { name: 'Sam' } })
    shown.rerender(page('/admin/courses', { onLeave }))
    expect(portal.show).toHaveBeenLastCalledWith('/admin/courses')
    expect(portal.open).toHaveBeenCalledOnce()
    host.leave('/profile')
    expect(onLeave).toHaveBeenCalledWith('/profile')
    expect(await host.call('ban_person', {})).toEqual({ ok: false, status: 409, say: 'No.' })
    shown.unmount()
    expect(portal.close).toHaveBeenCalledOnce()
  })

  it('says so when it does not come, and tries again', async () => {
    portal.fetch.mockRejectedValueOnce(new Error('offline'))
    render(page('/admin'))
    fireEvent.click(await screen.findByText('Try Again'))
    await waitFor(() => expect(portal.open).toHaveBeenCalledOnce())
  })

  it('has a tab on Profile with the address for an AI', () => {
    const go = vi.fn()
    render(<AdminTab onNavigate={go} />)
    expect(screen.getByText('https://api.example/mcp/admin')).toBeTruthy()
    fireEvent.click(screen.getByTestId('admin-open-portal'))
    expect(go).toHaveBeenCalledWith('/admin')
    expect(profileTabOf('/profile/admin')).toBe('admin')
  })

  it('knows its own addresses', () => {
    expect(['/admin', '/admin/', '/admin/people/x', '/admin?x=1'].every(inAdmin)).toBe(true)
    expect(['/administrator', '/', '/create/admin'].some(inAdmin)).toBe(false)
  })

  it('looks like any other wrong address, including the name in the bar', () => {
    expect(parseSiteRoute('/admin')).toMatchObject({ isNotHere: true, screenTitle: 'Not Here', pageKey: 'not-here' })
    expect(parseSiteRoute('/admin/people')).toMatchObject({ isNotHere: true, screenTitle: 'Not Here' })
  })
})
