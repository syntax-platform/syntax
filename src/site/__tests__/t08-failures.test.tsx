import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { clearLogEntries, getLogEntries } from '../core/log'
import { registerOfflineShell } from '../core/offline/registerSw'
import { generateServiceWorkerSource } from '../core/offline/swGenerator'
import { parseSyntaxBackup } from '../core/storage/deviceBackup'
import { pushCloudSnapshotToClerk } from '../core/sync/clerkSync'
import { SiteRootErrorBoundary } from '../SiteRootErrorBoundary'
import { dismissNotice } from '../notice/notify'

afterEach(() => {
  cleanup()
  clearLogEntries()
  dismissNotice()
  vi.restoreAllMocks()
})

describe('offline shell when a request fails', () => {
  it('keeps installing if one file is missing, and answers with a page when a fetch fails', () => {
    const source = generateServiceWorkerSource({ version: 't08', precacheUrls: ['./assets/app.js'] })
    expect(source).toContain('cache.add(url).catch')
    expect(source).toContain('function offlinePage()')
    expect(source).toContain("You're offline. Reconnect, then reload this page.")
    expect(source).toContain('.catch(() => offlinePage())')
  })

  it('tells the person and logs when the worker cannot register', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: vi.fn().mockRejectedValue(new Error('blocked')) },
    })
    const reg = await registerOfflineShell({ allowInDev: true })
    expect(reg).toBeNull()
    const entry = getLogEntries().find(item => item.event === 'offline.sw_register_failed')
    expect(entry?.level).toBe('warn')
    expect(entry?.data).toMatchObject({ reason: 'blocked' })
  })
})

describe('backup files that are not the current version', () => {
  it('logs an old version instead of failing silently', () => {
    expect(parseSyntaxBackup(JSON.stringify({ version: 0, data: {} }))).toBeNull()
    const entry = getLogEntries().find(item => item.event === 'profile.backup_unreadable')
    expect(entry?.level).toBe('warn')
    expect(entry?.data).toMatchObject({ reason: 'old-version' })
  })
})

describe('saving progress to an account', () => {
  it('replaces a raw failure with a message a person can follow', async () => {
    const user = {
      unsafeMetadata: {},
      update: vi.fn().mockRejectedValue(new Error('Clerk 500')),
    }
    await expect(pushCloudSnapshotToClerk(user, { v: 1, updatedAt: 't', theme: 'system', soundOn: true })).rejects.toThrow(
      'Your progress could not be saved to your account. Try again in a moment.',
    )
    const entry = getLogEntries().find(item => item.event === 'sync.failed')
    expect(entry?.data).toMatchObject({ reason: 'Clerk 500' })
  })
})

describe('the error page next step', () => {
  it('offers Reload as well as Try Again', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    function Thrower(): never {
      throw new Error('Root render error')
    }
    render(
      <SiteRootErrorBoundary channel="stable">
        <Thrower />
      </SiteRootErrorBoundary>,
    )
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy()
  })
})
