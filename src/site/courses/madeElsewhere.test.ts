import { beforeEach, expect, it, vi } from 'vitest'
import { resetAccountStoreForTest, setClerkActive, syncClerkUser, type SiteAccount } from '../account'
import { DEVICE_OWNER_KEY } from '../core/auth/deviceOwner'
import { askAccountAgain, setAccountAnswer } from '../core/sync/syncState'
import { getSiteCourses } from '.'

beforeEach(() => { localStorage.clear(); resetAccountStoreForTest(); setAccountAnswer(null) })

it('does not call a course missing before the account has said what it has', () => {
  setClerkActive(true)
  syncClerkUser({ uid: 'u1', handle: 'ada', displayName: 'Ada' } as SiteAccount)
  localStorage.setItem(DEVICE_OWNER_KEY, 'u1')
  const ask = vi.fn()
  setAccountAnswer({ uid: 'u1', state: 'coming', ask })
  expect(getSiteCourses().others).toBe('coming')
  setAccountAnswer({ uid: 'u1', state: 'failed', ask })
  expect(getSiteCourses().others).toBe('failed')
  askAccountAgain()
  expect(ask).toHaveBeenCalledOnce()
  expect(getSiteCourses().others).toBe('coming')
  setAccountAnswer({ uid: 'u1', state: 'here', ask })
  expect(getSiteCourses().others).toBe('here')
})
